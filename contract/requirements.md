# Feature contract: Club Gear Desk, "Reserve equipment"

Both implementations (code-based and low-code) must follow this file exactly. All data is fictional.

## User, problem, feature and scope

**User.** A member of a fictional student media club who needs to borrow a camera, tripod or microphone for a class project.

**Problem.** Today the club keeps its gear list in a chat. Members ask "is the camera free?", wait for a reply, and two people sometimes get promised the last tripod. Nobody can see how many items are left, and mistakes in item codes or quantities are only found later by hand.

**Feature.** One screen where a member types an item code and a quantity and presses *Reserve*. The app checks the request against the club catalog and either confirms it with a reservation number and the remaining stock, or rejects it with one clear reason. A confirmed reservation lowers the stock, so a repeated request for the last unit is rejected. A *Reset demo stock* action restores the starting catalog for testing.

**In scope.** Four fictional catalog items, quantity limits, maintenance status, stock that goes down after each reservation, sequential reservation numbers, and error messages for every rejected input.

**Out of scope.** Accounts and login, member names, returning items, dates and time slots, payment, email notifications, real databases and persistence after a restart or page reload. No real student records are used. The feature has no LLM component.

## Example data (starting catalog)

| Code | Name | Starting stock | Status |
|---|---|---|---|
| CAM-01 | Camera kit | 4 | available |
| TRI-02 | Tripod | 2 | available |
| MIC-03 | Wireless microphone | 1 | available |
| PRJ-04 | Mini projector | 1 | maintenance |

The first reservation after a reset gets number `R-001`; each confirmed reservation adds one. Rejected requests do not use a number.

## Inputs

| Field | Rules |
|---|---|
| `item` | Text. Leading and trailing whitespace is removed (only space, tab, carriage return and line feed; a no-break space is not removed), letters are upper-cased, then it must equal one of the four codes. |
| `quantity` | Text or number. After the same trimming it must be 1 to 3 digits and a whole number from 1 to 5. `2.5`, `1e1`, `-1`, `0005` and empty are invalid; `05` is valid. |

## Outputs

| Field | Meaning |
|---|---|
| `reserved` | `true` only for `RESERVED` |
| `reasonCode` | One of the five codes below |
| `message` | Human-readable text, identical in both versions |
| `reservationId` | `R-001`, `R-002`, ... for `RESERVED`, otherwise `null` |
| `stock` | Units left for every item after the request |

## Rules (checked in this order, first match wins)

| Order | Reason code | When | Message |
|---|---|---|---|
| 1 | `INVALID_ITEM` | the normalised code is not in the catalog | `Unknown item code. Use one of: CAM-01, TRI-02, MIC-03, PRJ-04.` |
| 2 | `INVALID_QUANTITY` | quantity breaks the input rule | `Quantity must be a whole number from 1 to 5.` |
| 3 | `ITEM_UNAVAILABLE` | the item is in maintenance | `<Name> is under maintenance and cannot be reserved.` |
| 4 | `INSUFFICIENT_STOCK` | quantity > units left | `Not enough stock: <left> x <Name> available, <qty> requested.` |
| 5 | `RESERVED` | otherwise; stock goes down by the quantity | `Reserved <qty> x <Name>. Reservation <id>. <left after> left.` |

A rejected request never changes the stock or the reservation counter.

## Acceptance criteria

- **AC1 (normal).** Given the starting catalog, reserving 1 x TRI-02 shows `RESERVED`, reservation `R-001`, and TRI-02 stock 1.
- **AC2 (boundary).** Reserving exactly the units left succeeds and leaves 0; one more than the units left is rejected with `INSUFFICIENT_STOCK` and the stock is unchanged.
- **AC3 (repeated operation).** After the only MIC-03 is reserved, a second identical request is rejected with `INSUFFICIENT_STOCK`, and the next successful reservation of another item gets the next number (`R-002`).
- **AC4 (invalid input).** Unknown codes give `INVALID_ITEM`; quantities 0, 6, `2.5` and `1e1` give `INVALID_QUANTITY`; in every case the message is shown on screen and stock does not change.
- **AC5 (failure handling).** An item in maintenance is rejected with `ITEM_UNAVAILABLE`. Input containing HTML is shown as plain text and never executed.
- **AC6 (reset).** *Reset demo stock* restores the catalog above and the next reservation is `R-001` again.

## Test cases

The ten shared cases T1–T10 and four security cases S1–S4 are in `test-cases.json`. They were written before either implementation. Six regression cases R1–R6 were added after the AI review (findings F1, F3, F4) and run in both versions too. Every case starts from a reset. A case with several steps runs them in order; the last step is the observed result.
