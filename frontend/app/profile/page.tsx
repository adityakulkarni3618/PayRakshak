"use client";

import Shell from "@/components/Shell";
import ProfileView from "@/components/ProfileView";

export default function ProfilePage() {
  return (
    <Shell>
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Your Profile
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Manage your UPI preferences, complaint defaults, and account security.
          </p>
        </div>
        <ProfileView authenticated />
      </div>
    </Shell>
  );
}
