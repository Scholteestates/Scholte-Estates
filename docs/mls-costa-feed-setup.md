# MLS Costa: creating our export feed (guide, 7 Dec 2026)

Source: "Instrucciones MLS COSTA para agencias con feed XML" (MLS Costa, supplied
by the user 7 Dec 2026), section 3.2. Nothing here is implemented yet; the import
starts only after the feed URL is supplied and the user says go.

## What section 3.2 says

- A paid account includes **one** export feed, in **Kyero V3** format. More feeds
  cost extra.
- Feeds are meant to be loaded into **your own CRM**, and from there sent to your
  website and portals.
- **Do not send this feed's properties directly to property portals.**
- **Do not share the feed with any other agency.**
- Two ways to build it (menu **XML EXPORTS**):
  1. **Property Select Export** (3.2.1): name it, confirm, accept the terms of
     use, then pick properties one by one from the search ("Select Export" →
     Filter → tick each property). Can be emptied ("Flush") and rebuilt.
  2. **Criteria Export** (3.2.2): name it, choose the country, accept the terms,
     then set filters (provinces, costas, towns, types, price range, minimum
     bedrooms and bathrooms). The number of matching properties is shown on the
     right. New listings that match are **added automatically**; sold ones
     **disappear** and our system must remove them or mark them sold.
- Set the feed to **update daily**.
- Warning from MLS: other agencies' descriptions may contain agency-specific
  text ("20 years of experience", "book an inspection trip with us"). Publishing
  on your own website is allowed, but these texts need checking.
- From the rest of the document: listings are **resales only** (new builds are
  forbidden in the network); the listing agency's reference is the **Agents Ref**,
  not the System Ref; confirm the commission share with the listing agency
  before sending a home to a client (commission is shown in the back end, not in
  the feed).

## Recommendation: Criteria Export

We get one feed, so it should be the one that keeps itself current. A criteria
feed adds new matching listings and drops sold ones every day, which is what our
daily sync expects (a missing reference becomes "withdrawn", never "sold"
without a person). Nothing reaches the website without our own selection and
approval, so the criteria feed is a private pool to choose from, not a list of
homes we publish. A Property Select feed would need hand-picking inside MLS as
well as in our review.

### Starting filters (adjust after seeing the count)

| Filter | Start with | Why |
|---|---|---|
| Country | Spain | Required |
| Province | Alicante | Our area |
| Costa | Costa Blanca (South, if offered separately) | Our area |
| Towns | Rojales / Ciudad Quesada, Benijófar, Guardamar del Segura, Torrevieja, Orihuela Costa, San Fulgencio | Near the office, and towns where we already have checked area maps (La Mata and Los Balcones sit under Torrevieja; Playa Flamenca and Campoamor under Orihuela Costa) |
| Types | Villa, Bungalow, Town House, Quad House, Apartment, Penthouse, Duplex | Homes; leave out Land, Commercial, Parking, Other, Finca, Country House, Wooden or Mobile |
| Min bedrooms | 2 | Leaves out studios; change if you want them |
| Min bathrooms | 1 | |
| Price | Your choice (e.g. €100,000 to €1,000,000) | A business decision; the example band is only a starting point |
| Status | Active | |
| Update | Daily | MLS asks for it; matches our sync |

**First set-up (user decision, 7 Dec 2026):** no maximum price and no town
filter, so a specific €3.2 million resale the user wants to test is not
excluded. Narrow the filters later if the pool is too large.

Aim for a pool of a few hundred homes. If the count on the right is much larger,
narrow the towns or the price band first. Altea and Finestrat (Costa Blanca
North, also mapped) can be added later.

## Step by step (you, in the MLS Costa back end)

1. Sign in to the MLS Costa back end and open **XML EXPORTS** in the left menu.
2. Choose **Add Criteria Export**.
3. **Export name:** e.g. `Scholte website`. **Country:** Spain.
4. Read the terms of use, tick **Accept Terms of Use**, press **Add**. (Accepting
   the terms is yours to do; we can go through them together first.)
5. In the saved export, set the filters from the table above: Provinces, Costas,
   Select Town/City, Types, then Min/Max Price, Min Beds, Min Baths. Status: Active.
6. Check the **Properties** count on the right; narrow if needed.
7. Make sure the feed updates **daily**.
8. Copy the **Live Export URL**. Treat it like a password: send it to Claude in
   this chat (as with RedSP) and it goes only into the git-ignored `.env.local`
   as `MLSCOSTA_FEED_URL`, never into Git, logs or chat replies. Do not send it to
   anyone else.
9. Do not create a second export (it costs extra).

## Does our catalogue meet the "own CRM" requirement?

**In substance, yes; get Antonio's written confirmation before publishing.**

- MLS's point is that the feed is imported into the agency's own system, the
  agency chooses what to show, and it does not go straight to portals or other
  agencies. Our setup does exactly that: a daily private import into our own
  catalogue (`.private/listings/`), a person selects and approves each home, and
  only approved homes appear on our own website. We send nothing to portals and
  the feed link stays server-side.
- It is not a CRM in the usual sense (no contacts, leads or pipeline). If MLS
  reads "CRM" literally, the answer could differ, so ask before going live.
- What we must keep doing to stay within the rules:
  - never send MLS homes to portals and never share the feed link;
  - remove a home from the site when it leaves the feed (needs the unattended
    daily update, still to be built);
  - screen descriptions and photos for other agencies' contact details,
    branding and agency-specific claims (review checks exist);
  - flag any new build found in the resale feed;
  - show the listing as supplied by the listing agency's information, and
    confirm the **Agents Ref** and commission share before sending a home to a
    client.

### Draft question for Antonio (Spanish; you send it, if you want)

> Hola Antonio: para el feed de exportación de MLS COSTA, no usamos un CRM
> comercial. Importamos el feed cada día en nuestro propio catálogo privado;
> desde ahí seleccionamos y aprobamos manualmente cada vivienda antes de
> publicarla solo en nuestra web (scholteestates.com). No lo enviamos a portales
> ni lo compartimos con nadie. ¿Nos confirmas que este uso cumple el punto 3.2?
> Gracias. Christian Scholte, Scholte Estates.
