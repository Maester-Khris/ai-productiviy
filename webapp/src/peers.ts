export interface Peer {
  name: string;
  bio: string;
  interests: string[];
  goal: string;
  recoveryStory: string;
}

export interface RankedPeer {
  peer: Peer;
  sharedInterests: string[];
  matchedWords: string[];
  score: number;
}

export const PEERS: readonly Peer[] = [
  {
    name: "Elena",
    bio: "High school biology teacher who runs early mornings before grading papers.",
    interests: ["trail running", "botany", "sourdough baking"],
    goal: "Finish a fall half marathon",
    recoveryStory:
      "After missing ten days during midterms, Elena cut her weekday runs from 45 minutes to 20 minutes to fit before first period. She kept her Saturday long run intact and skipped any missed midweek miles instead of doubling up.",
  },
  {
    name: "Marcus",
    bio: "Software engineer and new father trying to rebuild cardio endurance from his home office.",
    interests: ["cycling", "espresso", "board games"],
    goal: "Run a sub-25 minute 5K",
    recoveryStory:
      "When newborn sleep schedules derailed his routine, Marcus banned himself from ever scheduling more than one workout per day. He locked in three 30-minute slots on Tuesday, Thursday, and Sunday so missed days never snowballed.",
  },
  {
    name: "Priya",
    bio: "Hospital pharmacist who balances rotating shifts with strength and mobility training.",
    interests: ["kettlebells", "podcasts", "indoor gardening"],
    goal: "Complete 12 consecutive weeks of strength training",
    recoveryStory:
      "After two weeks of overtime left her exhausted, Priya switched from a rigid Monday-to-Sunday calendar to a 10-day rolling cycle. Whenever a 12-hour shift forced a rest day, she simply resumed the next session in line without cramming.",
  },
  {
    name: "Hannah",
    bio: "Pediatric nurse who uses running to decompress after long clinical shifts.",
    interests: ["yoga", "mystery novels", "cooking"],
    goal: "Cross the finish line at her first 10K",
    recoveryStory:
      "After travel and flu cost her three weeks of training, Hannah repeated her last completed training week verbatim before moving forward. She scheduled her three weekly runs on non-consecutive days to guarantee 48 hours of recovery between efforts.",
  },
  {
    name: "Mateo",
    bio: "Freelance video editor who often works late nights against tight client deadlines.",
    interests: ["bouldering", "documentaries", "ramen"],
    goal: "Do 10 strict pull-ups and run 15 miles weekly",
    recoveryStory:
      "Late-night edits kept ruining Mateo's 6 a.m. alarms, so he permanently shifted his training window to 12:30 p.m. lunch breaks. He paired a 25-minute run on Tuesdays and Thursdays with short strength blocks on Saturdays.",
  },
  {
    name: "Owen",
    bio: "Restaurant line cook whose shifts end past midnight five nights a week.",
    interests: ["fermentation", "calisthenics", "soccer"],
    goal: "Stay consistent with four workouts per week",
    recoveryStory:
      "After burning out on early-morning gym trips, Owen anchored his workouts to the 2 p.m. gap right before his evening prep shift. He set a rule of two days on followed by one mandatory day off, regardless of which calendar day it fell on.",
  },
  {
    name: "Claire",
    bio: "Marketing manager who travels by plane at least twice a month for client pitches.",
    interests: ["swimming", "architectural tours", "podcasts"],
    goal: "Finish an Olympic-distance triathlon",
    recoveryStory:
      "Hotel gyms and delayed flights kept breaking Claire's momentum, so she swapped missed outdoor track workouts for 20-minute stationary bike sessions whenever she traveled. She also moved all key brick workouts to Saturday mornings at home.",
  },
  {
    name: "Caleb",
    bio: "Commercial electrician who starts work on job sites at 6:30 a.m.",
    interests: ["fishing", "barbecue", "weightlifting"],
    goal: "Deadlift twice his body weight safely",
    recoveryStory:
      "Long summer overtime shifts caused Caleb to skip three weeks of lifting, so he dropped his program from five days to a three-day full-body split. Limiting sessions to Tuesday, Thursday, and Saturday mornings gave him steady progress without burnout.",
  },
];

const STOP_WORDS = new Set(["the", "and", "for", "per", "day", "in", "of", "to", "with", "my", "on", "at", "her", "his"]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function rankPeers(
  userInterests: readonly string[],
  goalTitles: readonly string[],
  limit = 3,
): RankedPeer[] {
  const normalizedInterests = userInterests.map((i) => i.trim().toLowerCase()).filter(Boolean);
  const userInterestWords = new Set(normalizedInterests.flatMap(tokenize));
  const userGoalWords = new Set(goalTitles.flatMap(tokenize));
  const allUserWords = new Set([...userInterestWords, ...userGoalWords]);

  return PEERS.map((peer, index) => {
    const sharedInterests = peer.interests.filter((interest) => {
      const lower = interest.toLowerCase();
      if (normalizedInterests.includes(lower)) return true;
      const interestTokens = tokenize(lower);
      return interestTokens.some(
        (token) =>
          userInterestWords.has(token) ||
          normalizedInterests.some((ui) => (ui.length >= 3 && lower.includes(ui)) || (token.length >= 3 && ui.includes(token))),
      );
    });

    const peerWords = new Set([...tokenize(peer.goal), ...peer.interests.flatMap(tokenize)]);
    const matchedWords: string[] = [];
    for (const word of allUserWords) {
      if (peerWords.has(word)) matchedWords.push(word);
    }

    const score = sharedInterests.length * 3 + matchedWords.length;
    return { peer, sharedInterests, matchedWords, score, index };
  })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index))
    .slice(0, limit)
    .map(({ peer, sharedInterests, matchedWords, score }) => ({
      peer,
      sharedInterests,
      matchedWords,
      score,
    }));
}
