---
name: Furniture commerce rules
description: Business boundaries from the supplied furniture catalog package.
---

Furniture has no public catalog prices or price ranges. Customers may add multiple furniture items to the shared cart, alone or together with appliances, and submit a single order request. Individual “Contact Us to Order” inquiries remain available.

Unpriced furniture lines and the total of any order containing them must say “Consultar con la tienda,” never a zero-dollar or appliance-only final total. The store assigns furniture unit prices privately per order and adds them to the appliance amounts; this must not publish furniture prices in the catalog.

**Why:** The user explicitly changed the initial no-cart requirement to support combined furniture/appliance orders with prices added manually by the store.

**How to apply:** Preserve each furniture item's chosen size and quantity, allow order submission before its price is known, and keep pending prices distinct from zero through carts, receipts, admin, customer order history, and integrations.

Appliance shopping stays independent and must not change when furniture is imported or edited.

Supplier identity, supplier contact information, and the internal factory-code field are not public catalog content. Original source metadata is retained for administrators. Source entries marked for review remain drafts until reviewed; never publish them automatically just to increase the catalog count.

**Why:** These are the requirements supplied with the user's furniture catalog package, rather than a temporary UI choice.

**How to apply:** Honor these boundaries when adding furniture, importing replacement catalogs, editing inquiry flows, or extending Patio Shopping. Product photos must use persistent storage, and repeat imports must preserve administrator edits.

A catalog explicitly supplied as corrected supersedes the previous source data, but not later administrator edits or the product/size snapshots stored with customer requests. Apply source corrections once rather than reapplying them over future edits on every restart.

**Why:** Corrected imports must reach an already-populated database after publication; insert-only seeding handles new products but leaves old source errors unchanged.

**How to apply:** Compare corrected values with the previous import baseline, preserve independently edited fields, and retain historical requests when resolving removed or split source entries.
