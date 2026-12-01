import { Router } from 'express'
import { GetCommand, ScanCommand, PutCommand, QueryCommand, BatchWriteCommand, type BatchWriteCommandOutput } from '@aws-sdk/lib-dynamodb'
import { db, tableName } from '../db/dynamodb.js'
import { createChannelSchema } from '@chappy/shared'
import { authMiddleware } from '../middleware/authMiddleware.js'


const router = Router()

async function deleteChannelItems(channelPK: string) {
    const items: { PK: string; SK: string }[] = []
    let lastEvaluatedKey: Record<string, unknown> | undefined

    do {
        const result = await db.send(new QueryCommand({
            TableName: tableName,
            KeyConditionExpression: 'PK = :pk',
            ExpressionAttributeValues: {
                ':pk': channelPK
            },
            ExclusiveStartKey: lastEvaluatedKey
        }))

        for (const item of result.Items ?? []) {
            if (
                typeof item.PK === 'string' &&
                typeof item.SK === 'string'
            ) {
                items.push({
                    PK: item.PK,
                    SK: item.SK
                })
            }
        }

        lastEvaluatedKey = result.LastEvaluatedKey
    } while (lastEvaluatedKey)

    items.sort((a, b) => {
        if (a.SK === 'META') return 1
        if (b.SK === 'META') return -1
        return 0
    })

    for (let i = 0; i < items.length; i += 25) {
        let pending: NonNullable<BatchWriteCommandOutput['UnprocessedItems']>[string] =
            items.slice(i, i + 25).map(key => ({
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
            throw new Error('Some channel records could not be deleted')
        }
    }
}

router.get('/', async (req, res) => {
    try {
        const command = new ScanCommand({
            TableName: tableName,
            FilterExpression: 'SK = :sk AND begins_with(PK, :pk)',
            ExpressionAttributeValues: {
                ':sk': 'META',
                ':pk': 'CHANNEL#'
            }
        })
        const result = await db.send(command)
        res.json(result.Items ?? [])

    } catch (error) {

        console.error('DynamoDB error:', error)
        res.status(500).json({
            error: 'Could not fetch channels'
        })
    }
})

router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params
        const command = new GetCommand({
            TableName: tableName,
            Key: {
                PK: `CHANNEL#${id}`,
                SK: 'META'
            }
        })

        const result = await db.send(command)

        if (!result.Item) {
            res.status(404).json({ error: 'Channel not found' })
            return
        }
        res.json(result.Item)

    } catch (error) {

        console.error(error)
        res.status(500).json({ error: 'could not fetch channel' })
    }
})

router.post('/', authMiddleware, async (req, res) => {
    try {
        const validation = createChannelSchema.safeParse(req.body)

        if (!validation.success) {
            res.status(400).json({
                error: 'Invalid channel data',
                details: validation.error.flatten()
            })
            return
        }

        const { id, name, description, isLocked } = validation.data

        const channel = {
            PK: `CHANNEL#${id}`,
            SK: 'META',
            name,
            description,
            isLocked,
            createdBy: res.locals.user.id,
            createdAt: new Date().toISOString()
        }

        const command = new PutCommand({
            TableName: tableName,
            Item: channel,
            ConditionExpression: 'attribute_not_exists(PK)'
        })
        await db.send(command)
        res.status(201).json(channel)

    } catch (error) {

        if (
            error instanceof Error &&
            error.name === 'ConditionalCheckFailedException'
        ) {
            res.status(409).json({
                error: 'Channel already exists'
            })
            return
        }

        console.error('Could not create channel:', error)
        res.status(500).json({
            error: 'Could not create channel'
        })
    }

    router.delete('/:id', authMiddleware, async (req, res) => {
        try {
            const id = req.params.id

            if (typeof id !== 'string') {
                res.status(400).json({
                    error: 'Invalid channel ID'
                })
                return
            }

            if (id.toLowerCase() === 'general') {
                res.status(403).json({
                    error: 'The general channel cannot be deleted'
                })
                return
            }

            const result = await db.send(new GetCommand({
                TableName: tableName,
                Key: {
                    PK: `CHANNEL#${id}`,
                    SK: 'META'
                }
            }))

            if (!result.Item) {
                res.status(404).json({
                    error: 'Channel not found'
                })
                return
            }

            if (result.Item.createdBy !== res.locals.user.id) {
                res.status(403).json({
                    error: 'Only the channel creator can delete this channel'
                })
                return
            }

            await deleteChannelItems(`CHANNEL#${id}`)

            res.status(200).json({
                message: 'Channel deleted successfully'
            })

        } catch (error) {
            console.error('Could not delete channel:', error)

            res.status(500).json({
                error: 'Could not delete channel'
            })
        }
    })
})

export default router 