import assert from 'assert'
import ScoreHolder from './scoreHolder'

function testGetScore() {
    const sh = new ScoreHolder()
    sh.putScore('M1', 'SET 1 GAME 1 0-0')
    sh.putScore('M2', 'SET 1 GAME 1 0-0')
    sh.putScore('M2', 'SET 1 GAME 1 15-0')
    sh.putScore('M3', 'SET 2 GAME 3 0-30')
    

    assert.strict.equal(sh.getScore('M1'), 'SET 1 GAME 1 0-0')
    assert.strict.equal(sh.getScore('M2'), 'SET 1 GAME 1 15-0')
    assert.strict.equal(sh.getScore('M3'), 'SET 2 GAME 3 0-30')
}

function testGetScoreNotFound() {
    const sh = new ScoreHolder()

    assert.throws(() => sh.getScore('M1'))
}

function testGetHistory(input: string[] = [], expected: string[] = [], maxNumberOfScoresToRetrieve: number = 3) {
    const sh = new ScoreHolder(maxNumberOfScoresToRetrieve)
    const match = 'M1'
    input.forEach(score => sh.putScore(match, score))
    assert.deepStrictEqual(sh.getHistory(match), expected)
}

function testGetHistoryNotFound() {
    const sh = new ScoreHolder();

    assert.throws(() => sh.getHistory('M1'));
}

async function testWaitForNextScore() {
    const sh = new ScoreHolder()

    setTimeout(() => {
        sh.putScore('M2', 'SET 2 GAME 2 40-0')
    }, 100)

    // Store the score and make sure the assertion passes
    const value = await sh.waitForNextScore('M2')

    assert.strict.equal(value, 'SET 2 GAME 2 40-0')
}

async function testWaitForNextScoreUnsubscribesAfterOne() {
    const sh = new ScoreHolder()

    setTimeout(() => {
        sh.putScore('M1', 'SET 2 GAME 2 40-0')
        sh.putScore('M1', 'SET 2 GAME 3 0-0')
    }, 100)

    const score = await sh.waitForNextScore('M1')
    assert.strict.equal(score, 'SET 2 GAME 2 40-0')
}

async function testSubscribe() {
    const sh = new ScoreHolder()

    const values = [
        'SET 1 GAME 1 0-0',
        'SET 1 GAME 1 15-0',
        'SET 1 GAME 1 15-15'
    ]

    const received: string[] = []

    const putNext = () => {
        setTimeout(() => {
            const next = values.shift()
            if (next === undefined) return

            sh.putScore('M1', next)
            putNext()
        }, 100)
    }

    putNext()

    await new Promise<void>(resolve => {
        const subscriber = sh.subscribe('M1', score => {
            received.push(score)
            if (received.length === 3) {
                sh.unsubscribe(subscriber)

                assert.deepStrictEqual(received, [
                    'SET 1 GAME 1 0-0',
                    'SET 1 GAME 1 15-0',
                    'SET 1 GAME 1 15-15'
                ])

                resolve()
            }
        })
    })
}

function testMultipleSubscribers() {
    const sh = new ScoreHolder()

    let firstScore = ''
    let secondScore = ''

    sh.subscribe('M1', score => firstScore = score)
    sh.subscribe('M1', score => secondScore = score)

    sh.putScore('M1', 'SET 2 GAME 1 30-15')

    assert.strict.equal(firstScore, 'SET 2 GAME 1 30-15')
    assert.strict.equal(secondScore, 'SET 2 GAME 1 30-15')
}

function testSubscribersNotNotifiedWrongMatch() {
    const sh = new ScoreHolder();

    let received = '';

    sh.subscribe('M1', score => {
        received = score;
    });

    sh.putScore('M2', 'SET 2 GAME 1 30-15')

    assert.strict.equal(received, '')
}

function testUnsubscribe() {
    const sh = new ScoreHolder()
    let count = 0

    const subscriber = sh.subscribe('M1', () => {
        count++
    })

    sh.putScore('M1', 'SET 3 GAME 3 15-0')
    sh.unsubscribe(subscriber)
    sh.putScore('M1', 'SET 3 GAME 3 30-0')
    assert.strict.equal(count, 1)
}

async function runTests() {
    testGetScore()
    testGetScoreNotFound()
    testGetHistory(['SET 1 GAME 1 0-0', 'SET 1 GAME 1 15-0'], ['SET 1 GAME 1 0-0', 'SET 1 GAME 1 15-0'])
    testGetHistory(['SET 1 GAME 1 15-0', 'SET 1 GAME 2 30-30', 'SET 1 GAME 3 15-40', 'SET 2 GAME 1 15-15'], ['SET 1 GAME 2 30-30', 'SET 1 GAME 3 15-40', 'SET 2 GAME 1 15-15'])
    testGetHistory(
        ['SET 1 GAME 1 0-0', 'SET 1 GAME 1 15-0', 'SET 1 GAME 1 0-0'],
        ['SET 1 GAME 1 0-0', 'SET 1 GAME 1 15-0', 'SET 1 GAME 1 0-0'],
        10
    );
    testGetHistoryNotFound()
    await testWaitForNextScore()
    await testWaitForNextScoreUnsubscribesAfterOne()
    await testSubscribe()
    testMultipleSubscribers()
    testSubscribersNotNotifiedWrongMatch()
    testUnsubscribe()
}

runTests()