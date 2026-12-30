"""The pages around the app: /download (get it without an app store), /privacy and /terms."""

from html import escape

from server.api import clerk, settings

LAYOUT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} - AI Gym Assistant</title>
<link rel="icon" href="/icon-192.png">
<style>
  body {{ margin: 0; background: #090d15; color: #f4f6fb; font: 17px/1.55 system-ui, sans-serif; }}
  main {{ max-width: 560px; margin: 0 auto; padding: 40px 22px 60px; }}
  h1 {{ font-size: 32px; margin: 14px 0 4px; }}
  h2 {{ font-size: 20px; margin: 0 0 8px; }}
  section {{ background: #101725; border: 1px solid #1b2435; border-radius: 18px;
            padding: 18px 20px; margin-top: 16px; }}
  p {{ margin: 0 0 8px; }}
  ol, ul {{ margin: 8px 0 0; padding-left: 22px; }}
  a {{ color: #a3e635; }}
  .button {{ display: block; background: #a3e635; color: #0b1204; border-radius: 14px;
            padding: 14px; text-align: center; font-weight: 800; text-decoration: none; }}
  .logo {{ border-radius: 20px; }}
  footer {{ margin-top: 26px; color: #8a93a8; font-size: 15px; }}
</style>
</head>
<body><main>
{body}
<footer><a href="/">Open the app</a> &middot; <a href="/download">Download</a> &middot;
<a href="/privacy">Privacy</a> &middot; <a href="/terms">Terms</a></footer>
</main></body>
</html>
"""

ANDROID_READY = """<a class="button" href="{url}">Download for Android</a>
<ol>
  <li>Tap the button and open the downloaded file.</li>
  <li>Android asks if you trust this source: allow it for your browser.</li>
  <li>Tap <b>Install</b>. If Play Protect asks, let it scan the app.</li>
</ol>"""

ANDROID_WAITING = """<p>The Android file is not ready yet. Until then: open <a href="/">the app</a> in
Chrome, tap the menu <b>&#8942;</b> and choose <b>Add to Home screen</b>.</p>"""

DOWNLOAD = """<img class="logo" src="/icon-192.png" alt="" width="84" height="84">
<h1>AI Gym Assistant</h1>
<p>Your workouts, progress and meals, with a clear next step.</p>
<section><h2>Android</h2>{android}</section>
<section><h2>iPhone</h2>
<ol>
  <li>Open <a href="/">the app</a> in <b>Safari</b>.</li>
  <li>Tap the <b>Share</b> button.</li>
  <li>Choose <b>Add to Home Screen</b>. It then opens like any other app.</li>
</ol></section>
<section><h2>Computer</h2><p><a href="/">Open it in the browser</a>. Nothing to install.</p></section>"""

PRIVACY = """<h1>Privacy</h1>
<p>What the app keeps about you, why, and what you can do about it.</p>
<section><h2>Who is responsible</h2>
<p>{controller}. Questions or requests: ask{contact}.</p></section>
<section><h2>What is saved, and why</h2><ul>
  <li><b>Your login</b>: email address{clerk_login}. Reason: without it there is no account
      (GDPR article 6(1)(b), a contract with you).</li>
  <li><b>Health and training data</b>: name, sex, age, height, weight, level, goal, workouts and meals.
      Reason: to plan your training and keep it for you. Only with your clear consent
      (GDPR articles 6(1)(a) and 9(2)(a)).</li>
  <li><b>A profile picture</b>, only if you add one or log in with an account that has one.</li>
  <li><b>When you gave consent</b>, because the law asks for proof.</li>
  <li>Your internet address is used for a short time to stop attacks and is not saved in the
      app&#39;s database (GDPR article 6(1)(f), keeping the app safe).</li>
</ul></section>
<section><h2>Who gets it</h2><ul>
  <li>Your workouts and meals are stored on the app&#39;s own server{location}.</li>
  {clerk_line}{groq_line}
  <li>Nothing is sold and there are no ads or trackers.</li>
  <li>The owner of the app sees totals, such as the number of users.</li>
</ul></section>
<section><h2>The AI coach</h2>
<p>For advice, the app sends the exercise, weights and reps to the server. They are not kept for this
and do not train the model. The advice is only a suggestion; you decide.</p></section>
<section><h2>How long</h2>
<p>Until you delete your account or take back your consent. Backups, if there are any, are deleted
later. A login on a device ends by itself.</p></section>
<section><h2>Your rights</h2><ul>
  <li><b>Take back your consent</b> at any time: Profile &gt; Your data &gt; Stop saving my data.
      Your saved data is then deleted from the server. What happened before stays lawful.</li>
  <li><b>Get a copy</b>: Profile &gt; Your data &gt; Download my data.</li>
  <li><b>Correct</b> your details on the Profile page.</li>
  <li><b>Delete</b> everything: Profile &gt; Delete my account.</li>
  <li>You can also ask to limit the use of your data, or object to it.</li>
  <li>You can complain to the data protection authority of your country. In the EU:
      <a href="https://www.edpb.europa.eu/about-edpb/about-edpb/members_en">list of authorities</a>.</li>
</ul></section>
<section><h2>Without an account</h2>
<p>Then your data is saved on your device only. The AI coach still gets the exercise, weights and reps,
without your name, and does not keep them.</p></section>
<section><h2>Age</h2><p>The app is for people aged 16 or older.</p></section>"""

TERMS = """<h1>Terms</h1>
<section><h2>Advice, not medicine</h2>
<p>The coach is a computer model trained on the logs of 7 people, and it is often wrong. Its advice is a
suggestion. Choose weights you can lift safely, and ask a doctor first if you are ill, injured or
pregnant.</p></section>
<section><h2>Age</h2><p>The app is for people aged 16 or older.</p></section>
<section><h2>Food values</h2><p>Calories and nutrients are approximate. Sources: USDA FoodData Central, and Anses. 2025. Ciqual French food composition table (version of 3 November 2025).</p></section>
<section><h2>The service</h2>
<p>The app is a student project and is offered as it is, without a guarantee that it is always online.
Keep your password to yourself and do not use the app to harm others.</p></section>
<section><h2>Questions</h2><p>You can ask them{contact}.</p></section>"""


def _contact() -> str:
    email = escape(settings.CONTACT_EMAIL)
    return f' at <a href="mailto:{email}">{email}</a>' if email else " from the owner of the app"


def _page(title: str, body: str) -> str:
    return LAYOUT.format(title=title, body=body)


def download() -> str:
    url = settings.ANDROID_APP_URL
    # only a real https address may become the button's link
    ready = url.startswith("https://")
    android = ANDROID_READY.format(url=escape(url)) if ready else ANDROID_WAITING
    return _page("Download", DOWNLOAD.format(android=android))


def privacy() -> str:
    clerk_line = (
        "<li>Clerk (clerk.com), a company in the USA, handles the login: it keeps your email, "
        "password and picture. When the login page opens, it also sees your internet address. "
        "It says it is certified under the EU-U.S. Data Privacy Framework.</li>"
        if clerk.ENABLED
        else ""
    )
    groq_line = (
        "<li>Groq (groq.com) may reword the coach&#39;s sentence. It gets the exercise, weight and "
        "reps, never your name or email.</li>"
        if settings.GROQ_API_KEY
        else ""
    )
    return _page(
        "Privacy",
        PRIVACY.format(
            clerk_login=" and login" if clerk.ENABLED else " and a scrambled password",
            clerk_line=clerk_line,
            groq_line=groq_line,
            contact=_contact(),
            controller=escape(settings.CONTROLLER_NAME) or "The owner of this app",
            location=f" ({escape(settings.SERVER_LOCATION)})" if settings.SERVER_LOCATION else "",
        ),
    )


def terms() -> str:
    return _page("Terms", TERMS.format(contact=_contact()))
