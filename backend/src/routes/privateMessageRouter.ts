import { Router } from 'express'
import { QueryCommand, ScanCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { randomUUID } from 'node:crypto'
import { createMessageSchema } from '@chappy/shared'
import { db, tableName } from '../db/dynamodb.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()

type User = {
    id: string
    username: string
}

type AuthUser = {
    id: string
    username: string
}

function getConversationId(userId1: string, userId2: string) {
    const sortedIds = [userId1, userId2].sort()
    return `PRIVATE#${sortedIds[0]}#${sortedIds[1]}`
}

async function findUserById(userId: string): Promise<User | null> {
    let lastEvaluatedKey: Record<string, unknown> | undefined

    do {
        const result = await db.send(new ScanCommand({
            TableName: tableName,
            FilterExpression: 'begins_with(PK, :pk) AND SK = :sk AND #id = :id',
            ExpressionAttributeNames: {
                '#id': 'id'
            },
            ExpressionAttributeValues: {
                ':pk': 'USER#',
                ':sk': 'PROFILE',
                ':id': userId
            },
            ProjectionExpression: '#id, username',
            ExclusiveStartKey: lastEvaluatedKey
        }))

        const user = result.Items?.[0]

        if (
            user &&
            typeof user.id === 'string' &&
            typeof user.username === 'string'
        ) {
            return {
                id: user.id,
                username: user.username
            }
        }

        lastEvaluatedKey = result.LastEvaluatedKey
    } while (lastEvaluatedKey)

    return null
}

async function ensureConversation(
    currentUser: User,
    otherUser: User
) {
    const conversationId = getConversationId(
        currentUser.id,
        otherUser.id
    )

    const createdAt = new Date().toISOString()

    const users = [
        { user: currentUser, otherUser },
        { user: otherUser, otherUser: currentUser }
    ]

    const operations = [
        db.send(new UpdateCommand({
            TableName: tableName,
            Key: {
                PK: conversationId,
                SK: 'META'
            },
            UpdateExpression:
                'SET participantIds = :participantIds, createdAt = if_not_exists(createdAt, :createdAt)',
            ExpressionAttributeValues: {
                ':participantIds': [currentUser.id, otherUser.id].sort(),
                ':createdAt': createdAt
            }
        })),
        ...users.map(({ user, otherUser: participant }) =>
            db.send(new UpdateCommand({
                TableName: tableName,
                Key: {
                    PK: `USER#${user.username.toLowerCase()}`,
                    SK: `PRIVATE#${participant.id}`
                },
                UpdateExpression:
                    'SET conversationId = :conversationId, otherUserId = :otherUserId, otherUsername = :otherUsername, createdAt = if_not_exists(createdAt, :createdAt)',
                ExpressionAttributeValues: {
                    ':conversationId': conversationId,
                    ':otherUserId': participant.id,
                    ':otherUsername': participant.username,
                    ':createdAt': createdAt
                }
            }))
        )
    ]

    await Promise.all(operations)

    return conversationId
}

router.get('/', authMiddleware, async (req, res) => {
    const user = res.locals.user as AuthUser

    try {
        const conversations: Record<string, unknown>[] = []
        let lastEvaluatedKey: Record<string, unknown> | undefined

        do {
            const result = await db.send(new QueryCommand({
                TableName: tableName,
                KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
                ExpressionAttributeValues: {
                    ':pk': `USER#${user.username.toLowerCase()}`,
                    ':prefix': 'PRIVATE#'
                },
                ExclusiveStartKey: lastEvaluatedKey
            }))

            conversations.push(...(result.Items ?? []))
            lastEvaluatedKey = result.LastEvaluatedKey
        } while (lastEvaluatedKey)

        conversations.sort((a, b) => {
            const dateA = String(a.lastMessageAt ?? a.createdAt ?? '')
            const dateB = String(b.lastMessageAt ?? b.createdAt ?? '')
            return dateB.localeCompare(dateA)
        })

        res.json(conversations)
    } catch (error) {
        console.error('Could not fetch private conversations:', error)
        res.status(500).json({
            error: 'Could not fetch private conversations'
        })
    }
})

router.get('/:userId', authMiddleware, async (req, res) => {
    const { userId } = req.params
    const currentUser = res.locals.user as AuthUser

    if (
        typeof userId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
    ) {
        res.status(400).json({ error: 'Invalid user ID' })
        return
    }

    if (userId === currentUser.id) {
        res.status(400).json({
            error: 'You cannot open a conversation with yourself'
        })
        return
    }

    try {
        const otherUser = await findUserById(userId)

        if (!otherUser) {
            res.status(404).json({ error: 'User not found' })
            return
        }

        const conversationId = await ensureConversation(
            currentUser,
            otherUser
        )

        const result = await db.send(new QueryCommand({
            TableName: tableName,
            KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
            ExpressionAttributeValues: {
                ':pk': conversationId,
                ':prefix': 'MESSAGE#'
            },
            ScanIndexForward: false,
            Limit: 50
        }))

        res.json({
            conversationId,
            user: otherUser,
            messages: (result.Items ?? []).reverse()
        })
    } catch (error) {
        console.error('Could not fetch private messages:', error)
        res.status(500).json({
            error: 'Could not fetch private messages'
        })
    }
})

router.post('/:userId', authMiddleware, async (req, res) => {
    const { userId } = req.params
    const currentUser = res.locals.user as AuthUser

    if (
        typeof userId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
    ) {
        res.status(400).json({ error: 'Invalid user ID' })
        return
    }

    if (userId === currentUser.id) {
        res.status(400).json({
            error: 'You cannot send a message to yourself'
        })
        return
    }

    const parsed = createMessageSchema.safeParse(req.body)

    if (!parsed.success) {
        res.status(400).json({
            error: 'Invalid message',
            details: parsed.error.flatten()
        })
        return
    }

    try {
        const otherUser = await findUserById(userId)

        if (!otherUser) {
            res.status(404).json({ error: 'User not found' })
            return
        }

        const conversationId = await ensureConversation(
            currentUser,
            otherUser
        )

        const messageId = randomUUID()
        const createdAt = new Date().toISOString()

        const message = {
            PK: conversationId,
            SK: `MESSAGE#${createdAt}#${messageId}`,
            id: messageId,
            conversationId,
            senderId: currentUser.id,
            recipientId: otherUser.id,
            username: currentUser.username,
            content: parsed.data.content,
            createdAt
        }

        await db.send(new PutCommand({
            TableName: tableName,
            Item: message,
            ConditionExpression:
                'attribute_not_exists(PK) AND attribute_not_exists(SK)'
        }))

        const preview = parsed.data.content.slice(0, 100)

        await Promise.all([
            db.send(new UpdateCommand({
                TableName: tableName,
                Key: {
                    PK: `USER#${currentUser.username.toLowerCase()}`,
                    SK: `PRIVATE#${otherUser.id}`
                },
                UpdateExpression:
                    'SET lastMessageAt = :createdAt, lastMessagePreview = :preview',
                ExpressionAttributeValues: {
                    ':createdAt': createdAt,
                    ':preview': preview
                }
            })),
            db.send(new UpdateCommand({
                TableName: tableName,
                Key: {
                    PK: `USER#${otherUser.username.toLowerCase()}`,
                    SK: `PRIVATE#${currentUser.id}`
                },
                UpdateExpression:
                    'SET lastMessageAt = :createdAt, lastMessagePreview = :preview',
                ExpressionAttributeValues: {
                    ':createdAt': createdAt,
                    ':preview': preview
                }
            }))
        ])

        const { PK, SK, ...responseMessage } = message

        res.status(201).json(responseMessage)
    } catch (error) {
        console.error('Could not send private message:', error)
        res.status(500).json({
            error: 'Could not send private message'
        })
    }
})

export default router