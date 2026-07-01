interface Subscriber {
    match: string;
    update(score: string): void;
}

interface SubscriberManager {
    addSubscriber(subscriber: Subscriber): void;
    removeSubscriber(subscriber: Subscriber): void;
    notifySubscribers(match: string, score: string): void;
}

export class ScoreSubscriberManager implements SubscriberManager {
    private subscribers: Subscriber[] = [];

    addSubscriber(subscriber: Subscriber): void {
        this.subscribers.push(subscriber);
    }

    removeSubscriber(subscriber: Subscriber): void {
      this.subscribers = this.subscribers.filter(sub => sub !== subscriber);
    }

    setScore(newScore: string, match: string): void {
        this.notifySubscribers(match, newScore);
    }

    notifySubscribers(match: string, score: string): void {
        for (const subscriber of [...this.subscribers]) {
            if (subscriber.match === match) {
                subscriber.update(score);
            }
        }
    }
}

export class ScoreSubscriber implements Subscriber {
    public readonly match: string;
    private callback: (score: string) => void
  
    constructor(match: string, callback: (score: string) => void) {
        this.match = match;
        this.callback = callback;
    }

    update(score: string): void {
        this.callback(score);
    }
}

export class SingleScoreSubscriber extends ScoreSubscriber {
    constructor(
        match: string,
        callback: (score: string) => void,
        private remove: () => void
    ) {
        super(match, callback);
    }

    update(score: string): void {
        super.update(score);
        this.remove();
    }
}

type MatchStatsCollection = Record<string, string[]>;

export default class ScoreHolder {
    private matchStatsCollection: MatchStatsCollection;
    private maxNumberOfScoresToRetrieve: number;
    private scoreSubscriberManager: ScoreSubscriberManager;
    
    constructor(maxNumberOfScoresToRetrieve: number = 50) {
        this.matchStatsCollection = {};
        this.maxNumberOfScoresToRetrieve = Math.min(maxNumberOfScoresToRetrieve, 100);
        this.scoreSubscriberManager = new ScoreSubscriberManager();
    }

    matchExists(match: string): boolean {
        return this.matchStatsCollection[match] !== undefined;
    }

    putScore(match: string, score: string): void {
        if (this.matchExists(match)) {
            this.matchStatsCollection[match].push(score);
        } else {
            this.matchStatsCollection[match] = [score];
        }
        this.scoreSubscriberManager.setScore(score, match);
    }

    getScore(match: string): string {
        if (!this.matchExists(match)) {
          throw new Error(`Match ${match} not found, please try adding it`);
        }
        const scoreLength = this.matchStatsCollection[match].length;
        return this.matchStatsCollection[match][scoreLength - 1];
    }

    getHistory(match: string): string[] {
        if (!this.matchExists(match)) {
          throw new Error(`Match ${match} not found, please try adding it`);
        }
        const scores = this.matchStatsCollection[match];
        if (scores.length < this.maxNumberOfScoresToRetrieve) {
          return scores;
        }
        return scores.slice(scores.length - this.maxNumberOfScoresToRetrieve);
    }

    waitForNextScore(match: string): Promise<string> {
        return new Promise(resolve => {
            let subscriber!: SingleScoreSubscriber;

            subscriber = new SingleScoreSubscriber(
                match,
                resolve,
                () => this.scoreSubscriberManager.removeSubscriber(subscriber)
            );

            this.scoreSubscriberManager.addSubscriber(subscriber);
        });
    }

    subscribe(
        match: string,
        callback: (score: string) => void
    ): ScoreSubscriber {
        const subscriber = new ScoreSubscriber(match, callback);
        this.scoreSubscriberManager.addSubscriber(subscriber);
        return subscriber;
    }
  
    unsubscribe(subscriber: ScoreSubscriber | SingleScoreSubscriber): void {
        this.scoreSubscriberManager.removeSubscriber(subscriber);
    }
}