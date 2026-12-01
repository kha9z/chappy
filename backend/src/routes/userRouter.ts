import { Router } from 'express'
import { PutCommand, GetCommand, ScanCommand, QueryCommand, BatchWriteCommand, DeleteCommand, type BatchWriteCommandOutput } from '@aws-sdk/lib-dynamodb'
import bcrypt from 'bcrypt'
import { randomUUID } from 'node:crypto'
import { registerUserSchema, loginUserSchema } from '@chappy/shared'
import { db, tableName } from '../db/dynamodb.js'
import jwt from 'jsonwebtoken'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()

type DbItem = {
    PK?: string
    SK?: string
    conversationId?: string
    otherUsername?: string
    createdBy?: string
}

type DynamoKey = {
    PK: string
    SK: string
}

async function getPartitionItems(
    pk: string,
    sortKeyPrefix?: string
): Promise<DbItem[]> {
    const items: DbItem[] = []
    let lastEvaluatedKey: Record<string, unknown> | undefined

    do {
        const result = await db.send(new QueryCommand({
            TableName: tableName,
            KeyConditionExpression: sortKeyPrefix
                ? 'PK = :pk AND begins_with(SK, :prefix)'
                : 'PK = :pk',
            ExpressionAttributeValues: sortKeyPrefix
                ? { ':pk': pk, ':prefix': sortKeyPrefix }
                : { ':pk': pk },
            ExclusiveStartKey: lastEvaluatedKey
        }))

        items.push(...((result.Items ?? []) as DbItem[]))
        lastEvaluatedKey = result.LastEvaluatedKey
    } while (lastEvaluatedKey)

    return items
}

async function deleteDatabaseItems(keys: DynamoKey[]) {
    const uniqueKeys = [
        ...new Map(
            keys.map(key => [`${key.PK}#${key.SK}`, key])
        ).values()
    ]

    for (let i = 0; i < uniqueKeys.length; i += 25) {
        let pending: NonNullable<BatchWriteCommandOutput['UnprocessedItems']>[string] =
            uniqueKeys
                .slice(i, i + 25)
                .map(key => ({
                    DeleteRequest: { Key: key }
                }))

        let attempts = 0

        while (pending.length > 0 && attempts < 5) {
            const result = await db.send(new BatchWriteCommand({
                RequestItems: {
                    [tableName]: pending
                }
            }))

            pending = result.UnprocessedItems?.[tableName] ?? []
            attempts++
        }

        if (pending.length > 0) {
            throw new Error('Some database records could not be deleted')
        }
    }
}

router.get('/', async (req, res) => {
    try {
        const users: {
            id: string
            username: string
        }[] = []

        let lastEvaluatedKey: Record<string, unknown> | undefined

        do {
            const command = new ScanCommand({
                TableName: tableName,
                FilterExpression: 'begins_with(PK, :pk) AND SK = :sk',
                ExpressionAttributeValues: {
                    ':pk': 'USER#',
                    ':sk': 'PROFILE'
                },
                ProjectionExpression: 'id, username',
                ExclusiveStartKey: lastEvaluatedKey
            })

            const result = await db.send(command)

            for (const item of result.Items ?? []) {
                if (
                    typeof item.id === 'string' &&
                    typeof item.username === 'string'
                ) {
                    users.push({
                        id: item.id,
                        username: item.username
                    })
                }
            }

            lastEvaluatedKey = result.LastEvaluatedKey
        } while (lastEvaluatedKey)

        users.sort((a, b) =>
            a.username.localeCompare(b.username)
        )

        res.json(users)

    } catch (error) {
        console.error('Could not fetch users:', error)

        res.status(500).json({
            error: 'Could not fetch users'
        })
    }
})


router.post('/register', async (req, res) => {
    try {
        const validation = registerUserSchema.safeParse(req.body)

        if (!validation.success) {
            res.status(400).json({
                error: 'Invalid registration data',
                details: validation.error.issues
            })
            return
        }

        const { username, password } = validation.data
        const normalizedUsername = username.toLowerCase()
        const passwordHash = await bcrypt.hash(password, 12)

        const user = {
            PK: `USER#${normalizedUsername}`,
            SK: `PROFILE`,
            id: randomUUID(),
            username,
            passwordHash,
            createdAt: new Date().toISOString()
        }

        const command = new PutCommand({
            TableName: tableName,
            Item: user,
            ConditionExpression: 'attribute_not_exists(PK)'
        })
        await db.send(command)

        res.status(201).json({
            message: 'User registered',
            user: {
                id: user.id,
                username: user.username,
                createdAt: user.createdAt
            }
        })

    } catch (error) {
        if (
            error instanceof Error &&
            error.name === 'ConditionalCheckFailedException'
        ) {
            res.status(409).json({
                error: 'Username already exists'
            })
            return
        }
        console.log(error)
        res.status(500).json({
            error: 'could not register user'
        })
    }
})

router.post('/login', async (req, res) => {
    try {
        const validation = loginUserSchema.safeParse(req.body)

        if (!validation.success) {
            res.status(400).json({
                error: 'Invalid login data',
                details: validation.error.issues
            })
            return
        }

        const { username, password } = validation.data
        const normalizedUsername = username.toLowerCase()

        const command = new GetCommand({
            TableName: tableName,
            Key: {
                PK: `USER#${normalizedUsername}`,
                SK: 'PROFILE'
            }
        })

        const result = await db.send(command)
        if (!result.Item) {
            res.status(401).json({
                error: 'Invalid username or password'
            })
            return
        }

        const passwordMatches = await bcrypt.compare(
            password,
            result.Item.passwordHash
        )

        if (!passwordMatches) {
            res.status(401).json({
                error: 'Invalid username or password'
            })
            return
        }

        const jwtSecret = process.env.JWT_SECRET
        if (!jwtSecret) {
            throw new Error('JWT_SECRET is not configured')
        }

        const token = jwt.sign(
            { username: result.Item.username },
            jwtSecret,
            {
                subject: result.Item.id,
                expiresIn: '1h'
            }
        )

        res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: result.Item.id,
                username: result.Item.username
            }
        })

    } catch (error) {
        console.error(error)

        res.status(500).json({
            error: 'Could not log in'
        })
    }
})


router.delete('/me', authMiddleware, async (req, res) => {
    const user = res.locals.user as {
        id: string
        username: string
    }

    try {
        const userPK = `USER#${user.username.toLowerCase()}`
        const keysToDelete: DynamoKey[] = []

        keysToDelete.push({
            PK: userPK,
            SK: 'PROFILE'
        })

        const privateReferences = await getPartitionItems(
            userPK,
            'PRIVATE#'
        )

        for (const reference of privateReferences) {
            if (reference.PK && reference.SK) {
                keysToDelete.push({
                    PK: reference.PK,
                    SK: reference.SK
                })
            }

            if (reference.otherUsername) {
                keysToDelete.push({
                    PK: `USER#${reference.otherUsername.toLowerCase()}`,
                    SK: `PRIVATE#${user.id}`
                })
            }

            if (reference.conversationId) {
                const conversationItems = await getPartitionItems(
                    reference.conversationId
                )

                for (const item of conversationItems) {
                    if (item.PK && item.SK) {
                        keysToDelete.push({
                            PK: item.PK,
                            SK: item.SK
                        })
                    }
                }
            }
        }

        let membershipKey: Record<string, unknown> | undefined

        do {
            const result = await db.send(new ScanCommand({
                TableName: tableName,
                FilterExpression: 'SK = :sk',
                ExpressionAttributeValues: {
                    ':sk': `MEMBER#${user.id}`
                },
                ExclusiveStartKey: membershipKey
            }))

            for (const item of result.Items ?? []) {
                if (
                    typeof item.PK === 'string' &&
                    typeof item.SK === 'string'
                ) {
                    keysToDelete.push({
                        PK: item.PK,
                        SK: item.SK
                    })
                }
            }

            membershipKey = result.LastEvaluatedKey
        } while (membershipKey)

        const ownedChannels: DbItem[] = []
        let channelKey: Record<string, unknown> | undefined

        do {
            const result = await db.send(new ScanCommand({
                TableName: tableName,
                FilterExpression:
                    'SK = :sk AND begins_with(PK, :pk) AND createdBy = :userId',
                ExpressionAttributeValues: {
                    ':sk': 'META',
                    ':pk': 'CHANNEL#',
                    ':userId': user.id
                },
                ExclusiveStartKey: channelKey
            }))

            ownedChannels.push(...((result.Items ?? []) as DbItem[]))
            channelKey = result.LastEvaluatedKey
        } while (channelKey)

        for (const channel of ownedChannels) {
            if (!channel.PK || channel.PK === 'CHANNEL#general') continue

            const channelItems = await getPartitionItems(channel.PK)

            for (const item of channelItems) {
                if (item.PK && item.SK) {
                    keysToDelete.push({
                        PK: item.PK,
                        SK: item.SK
                    })
                }
            }
        }

        await deleteDatabaseItems(keysToDelete)

        await db.send(new DeleteCommand({
            TableName: tableName,
            Key: {
                PK: userPK,
                SK: 'PROFILE'
            }
        }))

        res.status(200).json({
            message: 'Account and associated data deleted successfully'
        })

    } catch (error) {
        console.error('Could not delete user account:', error)

        res.status(500).json({
            error: 'Could not delete user account'
        })
    }
})


export default router