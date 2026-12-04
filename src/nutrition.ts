export const MAX_HUNGER = 20;
export type SavedNutrition = { fullness: number; expenditure: number };

export class Nutrition {
  fullness = MAX_HUNGER;
  private expenditure = 0;
  private recovery = 0;
  private starvation = 0;

  constructor(saved?: SavedNutrition) {
    if (!saved) return;
    if (Number.isInteger(saved.fullness)) this.fullness = Math.max(0, Math.min(MAX_HUNGER, saved.fullness));
    if (Number.isFinite(saved.expenditure)) this.expenditure = Math.max(0, Math.min(75, saved.expenditure));
  }

  serialize(): SavedNutrition {
    return { fullness: this.fullness, expenditure: this.expenditure };
  }

  spend(cost: number) {
    this.expenditure += cost;
    while (this.expenditure >= 75) {
      this.expenditure -= 75;
      this.fullness = Math.max(0, this.fullness - 1);
    }
  }

  eat(points: number) {
    if (this.fullness >= MAX_HUNGER) return false;
    this.fullness = Math.min(MAX_HUNGER, this.fullness + points);
    this.starvation = 0;
    return true;
  }

  reset() {
    this.fullness = MAX_HUNGER;
    this.expenditure = this.recovery = this.starvation = 0;
  }

  tick(seconds: number, moving: boolean, needsHealing: boolean): 'heal' | 'starve' | undefined {
    this.spend(seconds * (moving ? 1.65 : 1));
    this.recovery = this.fullness >= 17 && needsHealing ? this.recovery + seconds : 0;
    this.starvation = this.fullness === 0 ? this.starvation + seconds : 0;
    if (this.recovery >= 5) {
      this.recovery = 0;
      this.spend(21);
      return 'heal';
    }
    if (this.starvation >= 5) {
      this.starvation = 0;
      return 'starve';
    }
  }
}
