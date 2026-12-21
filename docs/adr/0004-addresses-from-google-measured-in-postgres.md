# Addresses come from Google, and distances are measured in Postgres

"Near me" needs coordinates for every Church and Event, and a typed address has none. So an Address is always picked from a search, backed by Google's Places API (New), and its coordinates are stored on the `addresses` row. An Event or Series is held at its Church (`at_church`) or at an Address of its own; one at its Church reads the Church's row, so the common case costs no look-up and a Church that moves takes its upcoming Events with it. Saving a new Church Address first pins Events that are over to the old one.

Distances use Postgres' own `cube` extension. Each address is a point on a globe of radius 1, held in a GiST index. A search finds the points inside a box, then measures each exactly: the straight line between two points on the globe gives the distance along its surface. Over 200,000 addresses, a 100 km search took about 3 ms with the index and 121 ms without it.

Google lets coordinates be kept for 30 days; only the place id may be kept for good. A daily job (`domains/locations/refresh.ts`) looks each address in use up again after 20 days and drops coordinates it couldn't refresh before day 30. One row per place, however often it is picked, keeps that cheap.

The daily limits on the Google project (300 autocomplete requests and 300 look-ups) keep it inside the free monthly allowance, so it can't cost anything. When a limit is reached, searching says so and everything else keeps working.

**To do:** set up a real billing account or credits for One Another before use outgrows the free allowance, or move to another address service. `domains/locations/provider` is the only code that knows about Google.

**To do:** only Australia is searched for now (`ADDRESS_COUNTRIES`). The aim is worldwide.

## Considered Options

- **PostGIS**: the usual choice for maps, and needed for shapes, routes or areas. We only measure from a point to a point, which `cube` indexes as well, without a large extension to install in development, CI and production.
- **`earthdistance`**: ready-made functions over `cube`, and our first version. Version 1.1 can't be indexed on Postgres 17 (`type "earth" does not exist`), which is what the preview database hit, and only a privileged role may install it. `cube` has neither problem.
- **Coordinates on each Event and Church**: one join fewer, but the same place would be looked up and refreshed once for every Event held there.
- **Geoapify**: its results may be stored for good, so no refresh job. In our own small trial it was weak on misspelt addresses, and since an address must be picked from the list, the list has to find it.
- **Keeping free text as the address**: nothing to look up, but such Events could never appear in "Near me". The text stays as Location details.
- **Google's own map widget**: can't be made to match the rest of the app, and needs a key in the browser.

## Consequences

- A search must use the same expression as the index (`onGlobe` in `domains/locations/dal/nearby.ts`), or Postgres reads every address. A test checks that it does.
- `GOOGLE_PLACES_API_KEY` must be set in production, or no address can be chosen.
