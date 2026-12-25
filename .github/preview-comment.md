### Preview deployed

$PREVIEW_URL

<details>
<summary>Test accounts &mdash; sign in with the email, code <code>00000000</code></summary>

The database is wiped and reseeded on every deploy. Each account below holds one kind of Grant, so you can see the app as that person. Anyone with a Grant gets the **Manage** tab; a red dot on it means Access requests are waiting for them.

#### Churches

| Account                                             | Role                                                      | What they can do                                                                                                              | Try                                                                                                                                                                         |
| --------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fr. Bishoy Lamie<br>`churchadmin1@example.com`      | Church admin, St. Mary                                    | Everything at St. Mary: its profile, team, Organisers, Series and Events, and every Helper request there                      | Manage shows 10 waiting requests and "2 more waiting" (camp volunteers, both Organisers, the Lenten Series)                                                                 |
| Deacon Mina Nashed<br>`churchadmin2@example.com`    | Church admin, St. Mark                                    | Everything at St. Mark                                                                                                        | Needs attention has a request on the Church, a Series and an Event. Annual Church Family Picnic &rarr; Helpers &rarr; History shows approved, denied, withdrawn and revoked |
| Fr. Antonious Farag<br>`churchadmin3@example.com`   | Church admin, St. George                                  | Everything at St. George                                                                                                      | A Church with nothing waiting: Manage without Needs attention                                                                                                               |
| `churchadmin4@` &hellip; `churchadmin6@example.com` | Church admins, St. Pishoy, St. Anthony, Archangel Michael | Everything at their Church                                                                                                    | &mdash;                                                                                                                                                                     |
| Maryam Iskander<br>`churchteam@example.com`         | Church Team, St. Mary                                     | Creates Events and Series hosted by St. Mary, and runs those they create. Can't touch anyone else's, the Church or its people | Create an Event, then try editing someone else's                                                                                                                            |

#### Organisers (groups inside St. Mary)

| Account                                    | Role                                    | What they can do                                                                                       | Try                                                                             |
| ------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Mariam Fahmy<br>`youthleader@example.com`  | Organiser Admin, St. Mary Youth         | Runs the Youth: its profile, its team, and the Events and Series it hosts. No say over St. Mary itself | Requests on St. Mary Youth, the Lenten Series it hosts, and that Series' Week 4 |
| Youssef Wahba<br>`youthteam@example.com`   | Organiser Team, St. Mary Youth          | Creates Events and Series hosted by St. Mary Youth, and runs those they create                         | Create an Event: the host is the Youth, not the Church                          |
| Marina Hanna<br>`sundayschool@example.com` | Organiser Admin, St. Mary Sunday School | Runs Sunday School, but not the Youth                                                                  | One request, on Sunday School                                                   |

#### Series and single Events

| Account                                              | Role                                      | What they can do                                                                                    | Try                                                      |
| ---------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Cantor George Mikhail<br>`seriesmanager@example.com` | Series Manager, Lenten Tasbeha Nights     | Runs the Series and every session: edits, adds, publishes, cancels, sees attendees, chooses Helpers | Requests on the Series and on Week 4                     |
| Deacon Peter Naguib<br>`serieseditor@example.com`    | Series Editor, Young Adults Fellowship    | Edits the Series and its sessions; can't add, publish or cancel them                                | Edit a session                                           |
| Kirollos Mansour<br>`eventstaff@example.com`         | Event Manager, Friday Midnight Praise     | That Event only: edits, publishes and cancels it, sees attendees, chooses its Helpers               | One request on Midnight Praise; nothing else at St. Mark |
| Verena Gerges<br>`eventeditor@example.com`           | Event Editor, Annual Church Family Picnic | Edits that Event only. Given the role when their Access request was approved                        | Inbox has "Request approved"; edit the picnic            |

#### Members and requesters (no Grants)

| Account                                                                                                                               | Who                                  | Try                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Mark Girgis<br>`user@example.com`                                                                                                     | Member with a request under review   | Book of Acts &mdash; Session 3 shows "Under review"; no Manage tab                                    |
| Sara Hanna<br>`user2@example.com`                                                                                                     | Member with nothing going on         | The app as a brand-new member; tap "Help out" on an Event to send a request                           |
| Bishoy Hanna<br>`bishoy@example.com`                                                                                                  | Requester who was declined           | Inbox has "Request declined" for the picnic                                                           |
| `abanoub@`, `christina@`, `fady@`, `mena@`, `rebecca@`, `philopater@`, `demiana@`, `youstina@`, `camp1@` &hellip; `camp8@example.com` | People waiting on the requests above | On the Event, Series, Church or Organiser they asked about, tap "Under review", then "Cancel request" |

A request on St. Verena (a Church with no admin yet) goes only to platform admins, and a request on the past Annual Vestry Meeting waits on nobody, so it shows nowhere.

</details>
