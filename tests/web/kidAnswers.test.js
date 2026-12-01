import test from 'node:test'
import assert from 'node:assert/strict'
import { CAMPAIGN_YEAR } from '../../src/data/demo.js'
import { quotaFor } from '../../src/data/ladders.js'
import { COUNSELOR, TOPICS } from '../../src/data/kidQuestions.js'
import { openingGreeting } from '../../src/lib/general613.js'
import { defaultChatReply } from '../../src/lib/defaultChat.js'
import { buildTraining, trainingCheshbon } from '../../src/lib/trainingBoard.js'
import {
  answerQuestion,
  answerSheet,
  ladderChangeReply,
  ladderConfirmedReply,
  looksLikeEcho,
  parseSpokenLadder,
  voiceCommand,
  wantsLadderChange,
} from '../../src/lib/kidAnswers.js'

function countQuestions(topics) {
  let n = 0
  for (const topic of topics) {
    for (const item of topic.items) {
      n += 1
      n += (item.f || []).length
    }
  }
  return n
}

const meir = {
  firstName: 'Meir',
  grade: '1',
  childGradeLabel: '1st',
  monthEn: 'Cheshvan',
  ladder: null,
  progress: { months: [], missionsTotal: 0, current: null },
}

test('the review sheet is in the scripted answers', () => {
  assert.equal(countQuestions(TOPICS), 163)
  assert.equal(answerSheet(meir).length, 163)
  assert.equal(answerSheet(meir).filter((row) => row.a === COUNSELOR).length > 0, true)
})

test('who made you is Tzivos Hashem, verbatim', () => {
  const found = answerQuestion('Who made you?', meir)
  assert.equal(found.reply, 'Tzivos Hashem made me!')
  assert.equal(found.shimmy, false)
})

test('a shimmy question asks the counselor and does not invent an answer', () => {
  const found = answerQuestion('How do I count my minutes?', meir)
  assert.equal(found.reply, COUNSELOR)
  assert.equal(found.shimmy, true)
  assert.equal(found.reply.includes('Suggested'), false)
})

test('putting in Tehillim is a guide, not something the commander types', () => {
  const found = answerQuestion('Can you put in my Tehillim for me?', meir)
  assert.equal(
    found.reply,
    'I can direct you how to do it! On your page, type how many kapitlach you said in the “Kapitlach I said” box and your minutes in the “Minutes I said” box, then tap Save. That\'s it!',
  )
  assert.equal(/\b(i entered|i'll enter|i put in|i saved)\b/i.test(found.reply), false)
})

test('a spoken ladder eight is ladder 8, and only a real ladder is confirmed', () => {
  assert.equal(parseSpokenLadder('change me to ladder eight'), 8)
  assert.equal(wantsLadderChange('change me to ladder eight'), true)
  assert.equal(wantsLadderChange('what does ladder eight mean'), false)
  const q = quotaFor('1', 'Cheshvan', 8)
  const change = ladderChangeReply('change me to ladder eight', meir)
  assert.equal(change.confirm, true)
  assert.equal(change.pickLadder, 8)
  assert.equal(
    change.reply,
    `Ladder 8 means you say ${q.v} kapitlach and ${q.m} minutes this month. Do you want me to switch you to ladder 8?`,
  )
  const blocked = ladderChangeReply('change me to ladder three', meir)
  assert.equal(blocked.confirm, undefined)
  assert.equal(blocked.pickLadder, null)
  assert.match(blocked.reply, /isn't one you can pick/)
  assert.equal(
    ladderConfirmedReply(8),
    "Done! You're now on ladder 8. You're training to say the whole Tehillim by 8th grade. Hatzlacha!",
  )
})

test('My Tehillim Training points at the card and uses its own progress line', () => {
  const progress = {
    year: 5787,
    yearStart: 'Tishrei',
    months: [
      { month: 'Tishrei', met: true, reported: true },
      { month: 'Cheshvan', met: false, reported: true },
    ],
    missionHistory: { pre1a: { Nissan: 8 } },
    current: { month: 'Cheshvan' },
    missionsTotal: 99,
  }
  const soldier = {
    ...meir,
    grade: '1',
    ladder: 8,
    yearStart: 'Tishrei',
    progress,
  }
  const board = buildTraining({
    grade: '1',
    ladder: 8,
    months: progress.months,
    priorMissions: 0,
    history: progress.missionHistory,
    year: 5787,
    quotaGrid: null,
    firstMonth: 'Tishrei',
    anchorMonth: 'Cheshvan',
  })
  const tally = trainingCheshbon(board)
  const reply = [
    'It\'s on your page under “My Tehillim Training.”',
    'Ladder 8 · every Shabbos Mevorchim, plus Rosh Hashana and Yom Kippur, through the grade this ladder finishes.',
    `${tally.earned} earned · ${tally.total} missions on this ladder`,
  ].join(' ')
  assert.ok(tally.earned > 0)
  assert.notEqual(tally.earned, progress.missionsTotal)
  const asks = [
    'My Tehillim Training',
    'my tehillim training',
    'training',
    'my training',
    'tehillim training',
    'What is My Tehillim Training?',
    "What's my Tehillim training?",
    'what is training',
    'the training',
    'my training please',
  ]
  for (const ask of asks) {
    const found = answerQuestion(ask, soldier)
    assert.equal(found.reply, reply, ask)
    assert.equal(found.shimmy, false)
    assert.equal(defaultChatReply(ask, soldier).reply, reply, ask)
  }
  assert.match(reply, /earned · \d+ missions on this ladder$/)
  assert.doesNotMatch(reply, /Pre-1A all the way|You're at/)
})

test('training progress is left out when the page has no training card', () => {
  const found = answerQuestion('My Tehillim Training', meir)
  assert.equal(found.reply, 'It\'s on your page under “My Tehillim Training.”')
  assert.equal(/\d/.test(found.reply), false)
  const custom = {
    ...meir,
    ladder: null,
    progress: {
      ...meir.progress,
      customLadder: { targetKapitlach: 80, finishLabel: '5th grade', finishGrade: '5', cells: {} },
    },
  }
  const board = buildTraining({
    grade: '1',
    ladder: null,
    months: [],
    priorMissions: 0,
    history: {},
    year: Number(CAMPAIGN_YEAR),
    quotaGrid: custom.progress.customLadder,
    firstMonth: 'Tishrei',
    anchorMonth: null,
  })
  const tally = trainingCheshbon(board)
  const foundCustom = answerQuestion('tehillim training', custom)
  assert.equal(
    foundCustom.reply,
    `It's on your page under “My Tehillim Training.” Custom ladder · finish 80 kapitlach by 5th grade. ${tally.earned} earned · ${tally.total} missions on this ladder`,
  )
})

test('a longer question that merely mentions training keeps its own answer', () => {
  const soldier = { ...meir, ladder: 8, gradeLabel: '8th' }
  const shimmy = answerQuestion('Why are Rosh Hashana and Yom Kippur in my Tehillim Training?', soldier)
  assert.equal(shimmy.reply, COUNSELOR)
  assert.equal(shimmy.shimmy, true)
  const why = answerQuestion('Why do I need to train?', soldier)
  assert.equal(why.reply, 'Saying all 150 kapitlach is a lot! Your ladder starts you with a smaller amount and adds a little more each month, so you can do it.')
  const howLong = answerQuestion('how long does training take', soldier)
  assert.equal(howLong.reply, 'It depends on your ladder. Ladder 8 finishes your training by 8th grade.')
  const medals = answerQuestion('my medals', soldier)
  assert.equal(medals.reply, 'No! Your missions and medals stay. A missed month just doesn\'t get a mission.')
})

test('yes and no are not sheet answers, and his own voice is an echo', () => {
  assert.equal(answerQuestion('yes', meir), null)
  assert.equal(answerQuestion('no', meir), null)
  const greeting = openingGreeting({ ...meir, situation: 'pick' })
  assert.equal(looksLikeEcho('Hi Meir, I\'m your virtual commander.', greeting), true)
  assert.equal(looksLikeEcho('change me to ladder eight', greeting), false)
  assert.equal(voiceCommand('be quiet'), 'stop')
  assert.equal(voiceCommand('say that again'), 'repeat')
})
