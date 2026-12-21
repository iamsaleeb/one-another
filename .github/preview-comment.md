### Preview deployed

$PREVIEW_URL

<details>
<summary>Test accounts &mdash; sign in with the email, code <code>000000</code></summary>

The database is wiped and reseeded on every deploy. Each account below holds one kind of Grant, so you can see the app as that person. Anyone with a Grant gets the **Manage** tab; a red dot on it means Access requests are waiting for them.

#### Churches

| Account                                             | Role                                                      | What they can do                                                                                                                    | Try                                                                                                                                                                         |
| --------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fr. Bishoy Lamie<br>`churchadmin1@example.com`      | Church admin, St. Mary                                    | Everything at St. Mary: its profile, Event managers, Organisers, Series and Events, and every Helper request there                  | Manage shows 10 waiting requests and "2 more waiting" (camp volunteers, both Organisers, the Lenten Series)                                                                 |
| Deacon Mina Nashed<br>`churchadmin2@example.com`    | Church admin, St. Mark                                    | Everything at St. Mark                                                                                                              | Needs attention has a request on the Church, a Series and an Event. Annual Church Family Picnic &rarr; Helpers &rarr; History shows approved, denied, withdrawn and revoked |
| Fr. Antonious Farag<br>`churchadmin3@example.com`   | Church admin, St. George                                  | Everything at St. George                                                                                                            | A Church with nothing waiting: Manage without Needs attention                                                                                                               |
| `churchadmin4@` &hellip; `churchadmin6@example.com` | Church admins, St. Pishoy, St. Anthony, Archangel Michael | Everything at their Church                                                                                                          | &mdash;                                                                                                                                                                     |
| Maryam Iskander<br>`eventmanager@example.com`       | Event manager, St. Mary                                   | Creates, edits, publishes and deletes St. Mary's Events and Series and reviews their Helpers. Can't change the Church or its people | Requests on the Lenten Series and the camp, but not the Organisers' own                                                                                                     |
| George Tadros<br>`eventcreator@example.com`         | Event creator, St. George                                 | Creates Events at St. George; edits only the ones they made                                                                         | Create an Event, then try editing someone else's                                                                                                                            |

#### Organisers (groups inside St. Mary)

| Account                                    | Role                                      | What they can do                                                                                      | Try                                                                             |
| ------------------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Mariam Fahmy<br>`youthleader@example.com`  | Organiser manager, St. Mary Youth         | Runs the Youth: its profile, Helpers, and the Events and Series it hosts. No say over St. Mary itself | Requests on St. Mary Youth, the Lenten Series it hosts, and that Series' Week 4 |
| Youssef Wahba<br>`youthhelper@example.com` | Organiser Event creator, St. Mary Youth   | Creates Events hosted by St. Mary Youth                                                               | Create an Event: the host is the Youth, not the Church                          |
| Marina Hanna<br>`sundayschool@example.com` | Organiser manager, St. Mary Sunday School | Runs Sunday School, but not the Youth                                                                 | One request, on Sunday School                                                   |

#### Series and single Events

| Account                                              | Role                                               | What they can do                                                                                           | Try                                                      |
| ---------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Cantor George Mikhail<br>`seriesmanager@example.com` | Series manager, Lenten Tasbeha Nights              | Edits the Series, adds and edits its sessions, reviews Helpers on it and its sessions. Can't see attendees | Requests on the Series and on Week 4                     |
| Deacon Peter Naguib<br>`seriescreator@example.com`   | Series session creator, Young Adults Fellowship    | Adds and edits sessions; can't change the Series itself                                                    | Add a session                                            |
| Kirollos Mansour<br>`eventstaff@example.com`         | Event manager of one Event, Friday Midnight Praise | That Event only: edits it, sees and checks in attendees, reviews its Helpers                               | One request on Midnight Praise; nothing else at St. Mark |
| Verena Gerges<br>`eventeditor@example.com`           | Event editor, Annual Church Family Picnic          | Edits that Event only. Got the role by an approved Access request                                          | Inbox has "Request approved"; edit the picnic            |

#### Members and requesters (no Grants)

| Account                                                                                                                               | Who                                  | Try                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Mark Girgis<br>`user@example.com`                                                                                                     | Member with a request under review   | Book of Acts &mdash; Session 3 shows "Under review"; no Manage tab                                    |
| Sara Hanna<br>`user2@example.com`                                                                                                     | Member with nothing going on         | The app as a brand-new member; tap "Help out" on an Event to send a request                           |
| Bishoy Hanna<br>`bishoy@example.com`                                                                                                  | Requester who was declined           | Inbox has "Request declined" for the picnic                                                           |
| `abanoub@`, `christina@`, `fady@`, `mena@`, `rebecca@`, `philopater@`, `demiana@`, `youstina@`, `camp1@` &hellip; `camp8@example.com` | People waiting on the requests above | On the Event, Series, Church or Organiser they asked about, tap "Under review", then "Cancel request" |

A request on St. Verena (a Church with no admin yet) goes only to platform admins, and a request on the past Annual Vestry Meeting waits on nobody, so it shows nowhere.

</details>
