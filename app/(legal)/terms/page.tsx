import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <article className="prose prose-sm max-w-none">
      <h1 className="mb-1 text-2xl font-bold">Terms of Service</h1>
      <p className="text-muted-foreground mb-8 text-sm">
        Effective date: 27 December 2026
      </p>

      <p>
        Welcome to <strong>1Another</strong>, a platform that helps people
        discover and connect with church events and communities. By creating an
        account or using the 1Another app, you agree to these Terms of Service.
        Please read them carefully.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        1. Acceptance of Terms
      </h2>
      <p>
        By accessing or using 1Another you confirm that you are at least 13
        years old, that you have read and understood these terms, and that you
        agree to be bound by them. If you do not agree, do not use the app.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">2. Your Account</h2>
      <p>
        You sign in with a code sent to your email. Never share that code, and
        keep your email account secure: you are responsible for all activity
        that occurs under your account. Provide accurate information when
        registering and keep it up to date. Notify us immediately if you suspect
        unauthorised access to your account.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">3. Acceptable Use</h2>
      <p>
        1Another has no tolerance for objectionable content or abusive
        behaviour. This covers everything you add to the app: events, series and
        other pages, photos, your name and profile, messages, and answers to
        questions. You agree not to post, upload, or send anything that:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Is offensive or hateful:</strong> attacks or demeans people
          for who they are, such as their race, ethnicity, nationality,
          religion, disability, age, sex, gender, or sexual orientation
        </li>
        <li>
          <strong>Harasses:</strong> bullies, threatens, stalks, or shames
          someone, or shares their private information without permission
        </li>
        <li>
          <strong>Is sexual:</strong> contains nudity, pornography, or sexually
          explicit material, or intimate images shared without consent
        </li>
        <li>
          <strong>Harms children:</strong> sexualises, exploits, grooms, or
          endangers a child in any way
        </li>
        <li>
          <strong>Is violent or dangerous:</strong> threatens, shows, or
          glorifies serious violence, or encourages terrorism, self-harm, or
          other dangerous acts
        </li>
        <li>
          <strong>Is spam or misleading:</strong> includes scams, false event
          details, pretending to be someone else, and unrelated advertising
        </li>
        <li>
          <strong>Breaks the law or others&rsquo; rights:</strong> includes
          using photos or text you do not have permission to use
        </li>
      </ul>
      <p className="mt-2">
        You also agree not to behave this way towards anyone through 1Another,
        or attempt to gain unauthorised access to other accounts or our systems.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        4. Reporting and Enforcement
      </h2>
      <p>
        If you see something that breaks these rules, please report it. When you
        are signed in, choose Report from the More options menu on an event,
        series, organiser, or church page. If you run an event or group, you can
        also report a person from the places where you manage people. You can
        email us too, using the address at the end of these terms. If someone is
        in immediate danger, contact the emergency services first.
      </p>
      <p className="mt-2">
        We aim to review reports within 24 hours. We do not share your name with
        the person you report, unless the law requires it.
      </p>
      <p className="mt-2">
        If content or behaviour breaks these rules, we may remove the content,
        take away roles, and suspend or close accounts, without notice where
        needed. We may also report it to the authorities. If you think we made a
        mistake, contact us and we will look again.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">5. Event Bookings</h2>
      <p>
        When you register to attend an event you are making a commitment to the
        organising church or group. If you can no longer attend, please cancel
        your registration as early as possible so the spot can be offered to
        others. Repeated no-shows may result in restrictions on your account.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        6. Organiser Responsibilities
      </h2>
      <p>
        If you create or manage events on 1Another you are responsible for
        providing accurate event details (date, time, location, capacity) and
        for communicating any changes or cancellations to attendees in a timely
        manner. You must ensure your events comply with applicable laws and the
        rules of any venue or organisation involved.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        7. Intellectual Property
      </h2>
      <p>
        The 1Another name, logo, and app design are our property. You retain
        ownership of any content you post, but you grant us a licence to display
        it within the app to provide the service.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">8. Disclaimers</h2>
      <p>
        1Another is provided &ldquo;as is&rdquo;. We do not guarantee that the
        app will always be available, error-free, or that event information
        posted by organisers is accurate. We are not responsible for the conduct
        of users, organisers, or events listed on the platform.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        9. Limitation of Liability
      </h2>
      <p>
        To the maximum extent permitted by law, 1Another and its operators will
        not be liable for any indirect, incidental, or consequential damages
        arising from your use of the app. Nothing in these terms limits any
        right you have by law that cannot be excluded, including under consumer
        law.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">
        10. Changes to These Terms
      </h2>
      <p>
        We may update these terms from time to time. We will notify you of
        significant changes via the app. Continued use after changes take effect
        constitutes acceptance of the updated terms.
      </p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">11. Contact</h2>
      <p>
        Questions about these terms? Reach us at{" "}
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
