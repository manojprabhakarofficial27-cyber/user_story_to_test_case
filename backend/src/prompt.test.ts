import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPrompt } from './prompt'

test('buildPrompt includes a non-empty summary between the title and acceptance criteria', () => {
  const prompt = buildPrompt({
    storyTitle: 'Create a report',
    summary: 'A brief report overview',
    acceptanceCriteria: 'The report is downloadable'
  })

  assert.match(prompt, /Story Title: Create a report\n\nSummary:\nA brief report overview\n\nAcceptance Criteria:/)
})

test('buildPrompt omits missing or whitespace-only summaries and preserves existing details', () => {
  const withoutSummary = buildPrompt({
    storyTitle: 'Create a report',
    acceptanceCriteria: 'The report is downloadable',
    description: 'Report details',
    additionalInfo: 'CSV format'
  })
  const blankSummary = buildPrompt({
    storyTitle: 'Create a report',
    summary: ' \n ',
    acceptanceCriteria: 'The report is downloadable'
  })

  assert.doesNotMatch(withoutSummary, /\nSummary:/)
  assert.doesNotMatch(blankSummary, /\nSummary:/)
  assert.match(withoutSummary, /Description:\nReport details/)
  assert.match(withoutSummary, /Additional Information:\nCSV format/)
  assert.match(withoutSummary, /Acceptance Criteria:\nThe report is downloadable/)
})
