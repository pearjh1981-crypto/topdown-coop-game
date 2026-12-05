# ENDLESS HUNTER — Persistent Account Data

## First implementation milestone

This milestone establishes the database foundation for account-owned equipment and end-of-run settlement. It does not yet implement monster loot drops or the end-of-run screen.

## Tables

- `game_accounts`: registered accounts.
- `game_sessions`: hashed login sessions.
- `account_progress`: persistent player progression and equipped loadout.
- `account_inventory`: individually owned weapon, armor, and rune items with rarity and source-run metadata.
- `run_settlements`: one settlement record per account and run; the composite primary key prevents the same run from being settled twice.
- `mythic_ownership`: one owner per mythic weapon type (`mythic_sword`, `mythic_staff`, `mythic_bow`).

## Authenticated endpoints

- `GET /api/me`: account name and saved progression/loadout.
- `GET /api/inventory`: items owned by the signed-in account.
- `POST /api/equip`: equips an item only if it belongs to the signed-in account and matches the requested slot. Supported slots: weapon, armor, rune1, rune2.

Send the session token as `Authorization: Bearer <token>`.

## Migration behavior

Database initialization creates the new tables and loadout columns idempotently. Existing starter weapons in `account_progress.owned_weapons` are copied into `account_inventory` if they are not already present.

## Follow-up work

1. Create server-authoritative run IDs and temporary loot.
2. Award monster drops to the correct player or party.
3. Settle coins, XP, and items transactionally when the run ends.
4. Move settled items into permanent inventory exactly once.
5. Enforce mythic ownership in the actual drop-award transaction.
6. Implement armor and two rune effects in combat.
