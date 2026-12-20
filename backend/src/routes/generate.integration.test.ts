import assert from 'node:assert/strict'
import { AddressInfo } from 'node:net'
import test, { after, before } from 'node:test'
import express from 'express'
import { GroqClient } from '../llm/groqClient'
import { generateRouter } from './generate'

const app = express()
app.use(express.json())
app.use('/api/generate-tests', generateRouter)

const originalGenerateTests = GroqClient.prototype.generateTests
const originalApiKey = process.env.groq_API_KEY
let server: ReturnType<typeof app.listen>
let capturedPrompt = ''

before(async () => {
  process.env.groq_API_KEY = 'test-key'
  GroqClient.prototype.generateTests = async (_systemPrompt, userPrompt) => {
    capturedPrompt = userPrompt
    return {
      content: JSON.stringify({
        cases: [{
          id: 'TC-001',
          title: 'Create a report',
          steps: ['Submit report details'],
          expectedResult: 'The report is created',
          category: 'Positive'
        }],
        promptTokens: 10,
        completionTokens: 5
      }),
      model: 'test-model',
      promptTokens: 10,
      completionTokens: 5
    }
  }

  server = app.listen(0)
  await new Promise<void>(resolve => server.once('listening', resolve))
})

after(async () => {
  GroqClient.prototype.generateTests = originalGenerateTests
  if (originalApiKey === undefined) {
    delete process.env.groq_API_KEY
  } else {
    process.env.groq_API_KEY = originalApiKey
  }
  await new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve())
  })
})

async function postGenerateTests(body: Record<string, string>) {
  const { port } = server.address() as AddressInfo
  return fetch(`http://127.0.0.1:${port}/api/generate-tests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
}

test('POST /api/generate-tests accepts and forwards an optional summary', async () => {
  capturedPrompt = ''
  const response = await postGenerateTests({
    storyTitle: 'Create a report',
    summary: 'Generate a concise report',
    acceptanceCriteria: 'The report is downloadable'
  })

  assert.equal(response.status, 200)
  const result = await response.json() as { cases: Array<{ id: string }> }
  assert.equal(result.cases[0].id, 'TC-001')
  assert.match(capturedPrompt, /Summary:\nGenerate a concise report/)
})

test('POST /api/generate-tests preserves legacy requests without a summary', async () => {
  capturedPrompt = ''
  const response = await postGenerateTests({
    storyTitle: 'Create a report',
    acceptanceCriteria: 'The report is downloadable',
    description: 'Report details',
    additionalInfo: 'CSV format'
  })

  assert.equal(response.status, 200)
  assert.doesNotMatch(capturedPrompt, /\nSummary:/)
  assert.match(capturedPrompt, /Description:\nReport details/)
  assert.match(capturedPrompt, /Additional Information:\nCSV format/)
})
