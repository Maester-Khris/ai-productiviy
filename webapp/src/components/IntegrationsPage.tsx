import { type FormEvent, useState } from "react";
import { type IntegrationsData, isValidE164 } from "../dashboardData";

interface Props {
  integrations: IntegrationsData;
  onSavePhone: (phone: string) => void;
}

export function IntegrationsPage({ integrations, onSavePhone }: Props) {
  const [phoneInput, setPhoneInput] = useState(integrations.smsPhone);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  function handleSaveSms(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = phoneInput.trim();
    if (!trimmed) {
      onSavePhone("");
      setValidationError(null);
      setSavedNotice(true);
      return;
    }
    if (!isValidE164(trimmed)) {
      setValidationError("Enter a valid E.164 phone number (e.g. +14155552671).");
      setSavedNotice(false);
      return;
    }
    onSavePhone(trimmed);
    setValidationError(null);
    setSavedNotice(true);
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Integrations</h1>
        <p className="mt-1 text-sm text-stone-600">
          Preview notification channels. Live connections are not active in this demo.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Google Calendar</h2>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                Coming soon
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              Sync planned sessions and approved rebuilds directly with your Google Calendar.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="w-fit rounded-xl border border-stone-300 bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-500"
          >
            Coming soon
          </button>
        </article>

        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">SMS</h2>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                {integrations.smsPhone ? "Saved locally · Coming soon" : "Coming soon"}
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              Save your phone number in E.164 format locally. Live SMS sending is coming soon.
            </p>

            <form onSubmit={handleSaveSms} className="mt-3 space-y-2">
              <label htmlFor="sms-phone-input" className="block text-xs font-semibold text-stone-600">
                Phone number (E.164)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="sms-phone-input"
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(e.target.value);
                    setSavedNotice(false);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="+14155552671"
                  className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Save locally
                </button>
              </div>
              {validationError && (
                <p role="alert" className="text-xs font-medium text-missed">
                  {validationError}
                </p>
              )}
              {savedNotice && !validationError && (
                <p className="text-xs font-medium text-done">
                  {integrations.smsPhone
                    ? `Saved ${integrations.smsPhone} to this browser.`
                    : "Cleared saved phone number."}
                </p>
              )}
            </form>
          </div>

          <button
            type="button"
            disabled
            className="w-fit rounded-xl border border-stone-300 bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-500"
          >
            Coming soon
          </button>
        </article>

        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Email</h2>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                Coming soon
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              Receive weekly check-in summaries and schedule proposals by email.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="w-fit rounded-xl border border-stone-300 bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-500"
          >
            Coming soon
          </button>
        </article>

        <article className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Push notifications</h2>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                Coming soon
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              Get timely browser and mobile nudges before scheduled sessions start.
            </p>
          </div>
          <button
            type="button"
            disabled
            className="w-fit rounded-xl border border-stone-300 bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-500"
          >
            Coming soon
          </button>
        </article>
      </div>
    </div>
  );
}
