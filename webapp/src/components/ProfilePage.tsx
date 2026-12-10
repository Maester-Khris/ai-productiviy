import { type KeyboardEvent, useState } from "react";
import type { ProfileData } from "../dashboardData";
import type { RankedPeer } from "../peers";
import { PeopleLikeYouCard } from "./PeopleLikeYouCard";

interface Props {
  profile: ProfileData;
  peers: RankedPeer[];
  onChangeProfile: (next: ProfileData) => void;
}

export function ProfilePage({ profile, peers, onChangeProfile }: Props) {
  const [interestInput, setInterestInput] = useState("");

  function addInterest(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const exists = profile.interests.some((item) => item.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      onChangeProfile({ ...profile, interests: [...profile.interests, trimmed] });
    }
    setInterestInput("");
  }

  function handleInterestKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addInterest(interestInput);
    }
  }

  function removeInterest(target: string) {
    onChangeProfile({
      ...profile,
      interests: profile.interests.filter((item) => item !== target),
    });
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Profile</h1>
        <p className="mt-1 text-sm text-stone-600">
          Saved locally in this browser. Your interests and goals rank who appears in People like you.
        </p>
      </div>

      <section aria-labelledby="profile-form-heading" className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h2 id="profile-form-heading" className="text-sm font-bold text-ink">
          About you
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-semibold text-stone-600">
              Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={profile.name}
              onChange={(e) => onChangeProfile({ ...profile, name: e.target.value })}
              placeholder="Your name"
              className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
            />
          </div>

          <div>
            <label htmlFor="profile-interest-input" className="block text-xs font-semibold text-stone-600">
              Interests (press Enter to add)
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="profile-interest-input"
                type="text"
                value={interestInput}
                onChange={(e) => setInterestInput(e.target.value)}
                onKeyDown={handleInterestKeyDown}
                placeholder="e.g. trail running, kettlebells, yoga"
                className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
              />
              <button
                type="button"
                onClick={() => addInterest(interestInput)}
                disabled={!interestInput.trim()}
                className="shrink-0 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="profile-bio" className="block text-xs font-semibold text-stone-600">
            Bio
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            value={profile.bio}
            onChange={(e) => onChangeProfile({ ...profile, bio: e.target.value })}
            placeholder="Share your schedule or what keeps you moving..."
            className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
          />
        </div>

        <div>
          <span className="block text-xs font-semibold text-stone-600">Your interest chips</span>
          {profile.interests.length === 0 ? (
            <p className="mt-1.5 text-xs text-stone-500">
              No interests added yet. Type an interest above and press Enter.
            </p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {profile.interests.map((interest) => (
                <li
                  key={interest}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-teal-50/70 px-3 py-1 text-xs font-semibold text-primary"
                >
                  <span>{interest}</span>
                  <button
                    type="button"
                    onClick={() => removeInterest(interest)}
                    aria-label={`Remove ${interest}`}
                    className="rounded-full px-1 text-primary/80 hover:bg-primary/15 hover:text-primary"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <PeopleLikeYouCard peers={peers} />
    </div>
  );
}
