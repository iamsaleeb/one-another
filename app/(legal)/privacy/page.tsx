import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <article className="prose prose-sm max-w-none">
      <h1 className="mb-1 text-2xl font-bold">Privacy Policy</h1>
      <p className="text-muted-foreground mb-8 text-sm">
        Effective date: 28 December 2026
      </p>

      <p>
        This Privacy Policy explains how <strong>1Another</strong> collects,
        uses, and protects your personal information when you use our app.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        1. Information We Collect
      </h2>
      <p>We collect the following information when you use 1Another:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Account information:</strong> your email address and name
        </li>
        <li>
          <strong>Optional profile details:</strong> your photo, phone number,
          and date of birth, if you choose to add them
        </li>
        <li>
          <strong>Event activity:</strong> events you save or register for, the
          days you plan to attend, and churches and series you follow
        </li>
        <li>
          <strong>Registration answers:</strong> what you enter when you
          register for an event, including any files you upload. The people
          running the event choose the questions
        </li>
        <li>
          <strong>Content you add:</strong> events, series, photos, and other
          details you post, and messages you write when you ask to help
        </li>
        <li>
          <strong>Your roles:</strong> the churches, groups, and events you help
          run
        </li>
        <li>
          <strong>Reports:</strong> what you tell us when you report something,
          with a copy of what you reported. If someone reports you, we keep that
          report too, with your name, photo, and any message you wrote when
          asking to help
        </li>
        <li>
          <strong>Device and technical data:</strong> an ID for this app on your
          phone if you allow notifications, so we can send them, your IP
          address, which we use to limit sign-in attempts, and your time zone
        </li>
        <li>
          <strong>Usage data:</strong> the pages people visit and how quickly
          they load, to help us improve the app
        </li>
      </ul>
      <p className="mt-2">
        What you do on 1Another, such as following a church, may suggest your
        religious beliefs. This is sensitive information. By choosing to give it
        to us, you agree to us using it as this policy describes.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">
        2. How We Use Your Information
      </h2>
      <p>We use your information to:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Create your account and sign you in with a code sent to your email
        </li>
        <li>Show events, churches, and series relevant to you</li>
        <li>Handle your registrations and requests to help</li>
        <li>
          Send notifications about events, churches, and series you follow or
          help run. You can manage these in your profile settings
        </li>
        <li>
          Review reports, remove content that breaks our terms, and keep people
          safe
        </li>
        <li>Maintain, protect, and improve the app</li>
      </ul>
      <h2 className="mt-6 mb-2 text-lg font-semibold">
        3. How We Share Your Information
      </h2>
      <p>
        We do not sell your personal data. We share it only in these
        circumstances:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>People running an event:</strong> when you register for or
          attend an event, they can see your name, email address, the days you
          plan to attend, and your answers and files. This includes the
          event&rsquo;s managers, editors, and helpers, and those who run its
          series, group, or church. They can also download this information.
          Your phone number is included only if you enter it as an answer
        </li>
        <li>
          <strong>People you ask to help:</strong> those who manage the church,
          group, series, or event can see your name, photo, message, and role
        </li>
        <li>
          <strong>Everyone:</strong> events, series, and other pages you publish
          are public. We do not show your name on them as the person who added
          them
        </li>
        <li>
          <strong>1Another administrators:</strong> can see the information in
          the app when they need to run it, including reports and who made them
        </li>
        <li>
          <strong>Legal requirements:</strong> if required by law, or to protect
          our rights or someone&rsquo;s safety
        </li>
      </ul>
      <p className="mt-2">
        These companies process information for us so the app can work:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Vercel:</strong> hosts the app, stores photos and files, and
          measures usage. See{" "}
          <a
            href="https://vercel.com/legal/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary underline underline-offset-4"
          >
            Vercel&rsquo;s Privacy Policy
          </a>
        </li>
        <li>
          <strong>Resend:</strong> sends sign-in codes to your email address.
          See{" "}
          <a
            href="https://resend.com/legal/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary underline underline-offset-4"
          >
            Resend&rsquo;s Privacy Policy
          </a>
        </li>
        <li>
          <strong>Google Firebase:</strong> delivers push notifications using
          your device token. See{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary underline underline-offset-4"
          >
            Google&rsquo;s Privacy Policy
          </a>
        </li>
      </ul>
      <p className="mt-2">
        We also use a database provider to store the app&rsquo;s data. These
        companies may process information outside your country.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">4. Photos and Files</h2>
      <p>
        Photos and files you upload, including files in registration answers,
        are stored at long web addresses that are hard to guess. Anyone who has
        the address can open the file without signing in, so please do not
        upload anything highly sensitive.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">
        5. Data Retention and Deletion
      </h2>
      <p>
        We keep your account data for as long as you have an account. You can
        delete your account at any time in the app, under Profile, or by
        emailing us. If you are the only admin of a church, another admin must
        be approved first.
      </p>
      <p className="mt-2">
        Deleting your account in the app removes your profile, registrations,
        answers, follows, roles, and reports about you from the app straight
        away. If you ask us by email, we will do this within 30 days. Some
        things are kept:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Events and series you added, with their photos, because they belong to
          the church or group. They are no longer linked to you
        </li>
        <li>Reports you made, without a link to your account</li>
        <li>
          Reports about events, series, or groups you added, with a copy of what
          was reported, including its photo
        </li>
        <li>
          Your name in notifications others have already received, and
          information that people running events have already downloaded
        </li>
        <li>Anything we must keep by law</li>
      </ul>
      <h2 className="mt-6 mb-2 text-lg font-semibold">6. Your Rights</h2>
      <p>You have the right to:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Access the personal data we hold about you</li>
        <li>Request correction of inaccurate data</li>
        <li>Delete your account and associated data, as described above</li>
        <li>
          Turn off push notifications at any time in your profile settings
        </li>
        <li>Complain to your local privacy regulator</li>
      </ul>
      <p className="mt-2">
        To exercise these rights, contact us at{" "}
        <a
          href="mailto:support@oneanother.app"
          className="hover:text-primary underline underline-offset-4"
        >
          support@oneanother.app
        </a>
        .
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">7. Children</h2>
      <p>
        1Another is not directed at children under 13. We do not knowingly
        collect personal information from children under 13. If you believe a
        child has provided us with their data, please contact us and we will
        delete it promptly.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">8. Security</h2>
      <p>
        We protect your data with secure HTTPS connections and limits on who can
        see it in the app. You sign in with a one-time code, so we never hold a
        password for you. No method of transmission or storage is completely
        secure, but we take reasonable steps to protect your information.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">9. Cookies</h2>
      <p>
        We use cookies and similar storage on your device to keep you signed in,
        remember your time zone, and manage notifications. We do not use them
        for advertising.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">
        10. Changes to This Policy
      </h2>
      <p>
        We may update this policy from time to time. We will notify you of
        significant changes via the app. The effective date at the top of this
        page will reflect when the policy was last updated.
      </p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">11. Contact</h2>
      <p>
        Questions or concerns about your privacy? Contact us at{" "}
        <a
          href="mailto:support@oneanother.app"
          className="hover:text-primary underline underline-offset-4"
        >
          support@oneanother.app
        </a>
        .
      </p>
    </article>
  );
}
