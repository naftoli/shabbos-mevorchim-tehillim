import test from 'node:test'
import assert from 'node:assert/strict'
import { CAMPAIGN_YEAR } from '../../src/data/demo.js'
import { quotaFor } from '../../src/data/ladders.js'
import { COUNSELOR, TOPICS } from '../../src/data/kidQuestions.js'
import { openingGreeting } from '../../src/lib/general613.js'
import { defaultChatReply } from '../../src/lib/defaultChat.js'
import { buildTraining, trainingCheshbon } from '../../src/lib/trainingBoard.js'
import { OFF_TOPIC_REPLY } from '../../src/lib/topicGate.js'
import { NO_MATCH_REPLY } from '../../src/lib/siteSearch.js'
import {
  answerQuestion,
  answerSheet,
  ladderChangeReply,
  ladderConfirmedReply,
  ladderStepReply,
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
    'show my tehillim training',
    'show me my training',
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

const soldier = {
  firstName: 'Soldier',
  grade: '4',
  childGradeLabel: '4th',
  gradeLabel: '8th',
  monthEn: 'Kislev',
  monthHeb: 'Kislev',
  ladder: 8,
  progress: {
    missionsTotal: 12,
    current: { said: 20, quota: 40, minutes: 15, quotaLabel: 'מ', met: false },
    medal: { current: { name: 'Red' }, next: { name: 'Orange' }, missionsToNext: 6 },
  },
  social: {
    className: 'Grade 4a',
    classRank: 3,
    totalClasses: 10,
    schoolName: 'Demo School',
    needToPass: 2,
  },
  sMevorchim: { daysUntil: 12, hebDateLabel: '12 Kislev', monthEn: 'Kislev' },
}

test('my page questions use the existing sheet answer, including a couple of wordings', () => {
  const same = (asked, canonical) => {
    assert.equal(answerQuestion(asked, soldier).reply, answerQuestion(canonical, soldier).reply)
  }
  same('What do I need to say this month?', 'What do I say this month?')
  same('How many kapitlach did I say so far?', 'How many have I said?')
  same('How many kapitlach have I said?', 'How many have I said?')
  same('How many did I say already?', 'How many have I said?')
  same('How many do I have left?', 'How many are left?')
  same('How many kapitlach are left?', 'How many are left?')
  same('How many more do I have to say?', 'How many are left?')
  assert.equal(answerQuestion('How many are left?', soldier).reply, 'Just 20 more kapitlach to go!')
  same('Did I finish my mission?', 'Did I finish?')
  same('Where do I type my kapitlach?', 'How do I put in my Tehillim?')
  same('Where do I enter my kapitlach?', 'How do I put in my Tehillim?')
  same('How do I save my minutes?', 'How do I put in my Tehillim?')
  same('How do I save what I said?', 'How do I put in my Tehillim?')
  same('I put in the wrong number, how do I fix it?', 'I typed the wrong number')
  same('I entered the wrong number', 'I typed the wrong number')
  same('What ladder am I on?', 'Which ladder am I on?')
  same('Which ladder am I using?', 'Which ladder am I on?')
  same('What medal am I up to?', 'What medal do I have?')
  same('What medal have I earned?', 'What medal do I have?')
  same('How many missions do I have?', 'How many missions do I have?')
  same('What is my training?', 'What is My Tehillim Training?')
  same("What's my training?", 'What is My Tehillim Training?')
  same('Is my class a Perfect Platoon?', 'Is my class a Perfect Platoon?')
  same('What place is my class in?', "What's my class rank?")
  same('What place is my class?', "What's my class rank?")
  same('When is the next Shabbos Mevorchim?', 'When is the next Shabbos Mevorchim?')
  same('What happens if I miss a month?', 'Do I lose my medals if I miss?')
  same('What if I miss a month?', 'Do I lose my medals if I miss?')
  same('What is my minutes quota?', "What's my minute quota?")
  same("What's my minutes quota?", "What's my minute quota?")
  same('How many minutes do I need?', "What's my minute quota?")
  assert.equal(answerQuestion('What is my minutes quota?', soldier).reply, 'Your minute quota this month is 15 minutes. After Shabbos Mevorchim, put in the kapitlach you said and the minutes you said.')
  assert.equal(answerQuestion('What school am I in?', soldier).reply, 'Your school is Demo School. Your class is Grade 4a.')
  assert.equal(answerQuestion('what is my school', soldier).reply, 'Your school is Demo School. Your class is Grade 4a.')
  assert.equal(answerQuestion('which base am I in', soldier).reply, 'Your school is Demo School. Your class is Grade 4a.')
  const rank = answerQuestion("What's my school's rank?", {
    ...soldier,
    social: { ...soldier.social, schoolRank: 5, totalSchools: 40 },
  })
  assert.match(rank.reply, /ranks number 5 of 40/)
  assert.equal(answerQuestion('What is a ladder?', soldier).reply.startsWith('A ladder is your training plan.'), true)
  assert.equal(answerQuestion('How do I count my minutes?', soldier).reply, COUNSELOR)
  assert.equal(answerQuestion('How many kapitlach are there?', soldier).reply.includes('150 kapitlach'), true)
})

test('an easier ladder still offers the next ladder, and unrelated questions do not hit the sheet', () => {
  const step = ladderStepReply('Can I switch to an easier ladder?', soldier)
  assert.match(step.reply, /switch you to ladder/)
  assert.equal(answerQuestion("what's the weather", soldier), null)
  assert.equal(answerQuestion('purple elephant juice', soldier), null)
  assert.equal(defaultChatReply("what's the weather", soldier).reply, OFF_TOPIC_REPLY)
  assert.equal(defaultChatReply('purple elephant juice', soldier).reply, NO_MATCH_REPLY)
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
