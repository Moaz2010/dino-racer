// OWNER: C (gameplay). Rules of one race round on the open course, and the match score (Moaz's prototype spec).
//
// Race: everyone starts in a row across the start line. Leave the road and you sink and respawn; drop fully off
// the shared camera (or respawn off it) and you are OUT for the round.
// The round ends when someone crosses the finish, when only one racer is left, or when everyone is out.
// Scores: winner +3 (the finisher, else the last one standing), runner-up +1 (still racing and furthest along,
// else the last one knocked out). First to TARGET_SCORE wins the match.

export const TARGET_SCORE = 10;
export const WIN_POINTS = 3;
export const RUNNER_UP_POINTS = 1;
export const ROUND_TIME_LIMIT = 120; // seconds; safety net so a round always ends

export function createRoundRules(data) {
  let outCount = 0;
  let winnerByFinish = null;

  const rules = {
    /** New round. */
    reset(racers) {
      outCount = 0;
      winnerByFinish = null;
      for (const r of racers) r.round = { outOrder: 0, outCause: '', points: 0, result: '' };
    },
    /** Call every frame per racer while racing. Returns 'checkpoint', 'finish' or null. */
    update(racer, raceTime) {
      if (racer.finished || racer.out || racer.sink > 0) return null;
      const cpIndex = data.checkpoints[racer.nextCheckpoint];
      if (cpIndex === undefined || racer.trackIndex < cpIndex) return null;
      if (Math.abs(data.centre.lateral(racer.position, racer.trackIndex)) > data.width / 2 + 3) return null;
      racer.lastCheckpointIdx = cpIndex;
      racer.nextCheckpoint++;
      if (racer.nextCheckpoint < data.checkpoints.length) return 'checkpoint';
      racer.finished = true;
      racer.finishTime = raceTime;
      racer.finishPlace = 1;
      if (!winnerByFinish) winnerByFinish = racer;
      return 'finish';
    },
    /** Knock a racer out of the round. */
    knockOut(racer, cause) {
      if (racer.out || racer.finished) return false;
      racer.out = true;
      racer.round.outOrder = ++outCount;
      racer.round.outCause = cause;
      racer.sink = 0;
      racer.respawnTimer = 0;
      racer.dino.root.visible = false;
      return true;
    },
    /** Bigger = further ahead in this round. */
    progress(racer) {
      if (racer.finished) return 1e9 - racer.finishTime;
      return racer.trackIndex + racer.nextCheckpoint * 0.001;
    },
    /** 1-based position among the racers. Out racers rank behind everyone still racing. */
    position(racer, racers) {
      const key = (r) => (r.out ? -1e6 + r.round.outOrder : rules.progress(r));
      const p = key(racer);
      return 1 + racers.filter((r) => r !== racer && key(r) > p).length;
    },
    /** The furthest racer still on the course (not out). Finished racers count (camera stays on them). */
    leader(racers) {
      let best = null;
      for (const r of racers) if (!r.out && (!best || rules.progress(r) > rules.progress(best))) best = r;
      return best;
    },
    /** Should the round end now? */
    isOver(racers, raceTime) {
      if (winnerByFinish) return true;
      const alive = racers.filter((r) => !r.out);
      if (racers.length > 1 && alive.length <= 1) return true;
      if (racers.length === 1 && alive.length === 0) return true;
      return raceTime > ROUND_TIME_LIMIT;
    },
    /**
     * Give the round's points. Returns the racers sorted best first, each with r.round.points and .result.
     */
    score(racers) {
      const key = (r) => {
        if (r === winnerByFinish) return 3e9;
        if (!r.out) return 2e9 + rules.progress(r); // still racing
        return r.round.outOrder; // knocked out later = better
      };
      const order = racers.slice().sort((a, b) => key(b) - key(a));
      order.forEach((r, i) => {
        const pts = i === 0 ? WIN_POINTS : i === 1 ? RUNNER_UP_POINTS : 0;
        r.round.points = pts;
        r.score += pts;
        r.round.result = i === 0 ? (r === winnerByFinish ? 'finished first' : r.out ? 'last one out' : 'last one standing')
          : r.out ? `out (${r.round.outCause})` : 'still in the race';
      });
      if (racers.length === 1 && !winnerByFinish) {
        order[0].score -= order[0].round.points; // solo: only finishing scores
        order[0].round.points = 0;
      }
      return order;
    },
    get winnerByFinish() {
      return winnerByFinish;
    },
  };
  return rules;
}
