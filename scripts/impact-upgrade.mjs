// Generate SQL only. Run the complete DO block as the project admin in Supabase.
import assert from 'node:assert/strict';
import { cloneSeatsFromTemplate } from '../src/utils/seatTemplates.js';

const eventId = process.argv[2];
if (process.argv.length !== 3 || !/^EV-[a-zA-Z0-9][a-zA-Z0-9-]{0,196}$/.test(eventId)) {
  console.error('Usage: node scripts/impact-upgrade.mjs EV-<event-id>');
  process.exit(1);
}

// Encode the canonical map as one list of row widths per zone.
const seats = cloneSeatsFromTemplate('impact-arena');
assert.equal(seats.length, 12000);
const zones = new Map();
for (const { id, label, zone, row, number, x, y } of seats) {
  assert.match(zone, /^[A-Z0-9]+$/);
  if (!zones.has(zone)) zones.set(zone, []);
  const widths = zones.get(zone);
  if (y === widths.length + 1) widths.push(0);
  assert.equal(y, widths.length);
  assert.equal(row, String.fromCharCode(64 + y));
  assert.equal(number, ++widths[y - 1]);
  assert.equal(x, number);
  const suffix = String(number).padStart(2, '0');
  assert.equal(id, `${zone}-${row}-${suffix}`);
  assert.equal(label, `${zone}-${row}${suffix}`);
}
assert.equal(zones.size, 42);
const layout = [...zones].map(([zone, widths], i) =>
  `      (${i}, '${zone}', array[${widths}])`).join(',\n');

console.log(`-- PULSE: expand only ${eventId}. Run as a single atomic statement.
do $impact$
declare
  target constant text := '${eventId}';
  original jsonb;
  expected jsonb;
  replacement jsonb;
  saved jsonb;
  locked boolean;
begin
  if row_security_active('public.tickets') then
    raise exception 'Admin access to all tickets required';
  end if;
  with blocks (seq, zone, widths) as (
    values
${layout}
  ), places as (
    select seq, zone, y, n, chr(64 + y::int) as letter, lpad(n::text, 2, '0') as num
    from blocks
    cross join lateral unnest(widths) with ordinality as rows_in_zone(width, y)
    cross join lateral generate_series(1, width) as chairs(n)
  ), mapped as (
    select seq, zone, y, n, zone in ('A1','A2','A3','A4') as on_floor, jsonb_build_object(
      'id', zone || '-' || letter || '-' || num, 'label', zone || '-' || letter || num,
      'zone', zone, 'row', letter, 'number', n, 'x', n, 'y', y
    ) as seat from places
  )
  select jsonb_agg(seat order by seq, y, n),
         jsonb_agg(seat || jsonb_build_object(
           'x', (array[171,245,319,441,515,589])[n],
           'y', case when on_floor then 146 + 60 * (y-1) else 164 + 64 * (y-1) end
         )) filter (
           where n <= 6 and y <= case when on_floor then 3 else 2 end
         )
    into replacement, expected from mapped;

  -- Serialize with registration and event writes. Ordinary reads can continue.
  perform set_config('lock_timeout', '3s', true);
  lock table public.events in exclusive mode;
  select seats, status <> 'draft' into original, locked
  from public.events
  where id = target and "registrationMode" = 'seated' and "seatTemplateId" = 'impact-arena'
    and "startsAt" > clock_timestamp();
  if not found or jsonb_array_length(original) is distinct from 528
     or jsonb_array_length(expected) is distinct from 528 or not (original @> expected and original <@ expected)
     or jsonb_array_length(replacement) is distinct from 12000 then
    raise exception 'Expected an upcoming event with the original 528-seat IMPACT template';
  end if;
  if exists (select from public.tickets where "eventId" = target) then
    raise exception 'Ticket history exists for %, no changes made', target;
  end if;

  -- Suspend only the published-field guard inside this locked transaction.
  -- Any exception rolls back the data and trigger changes together.
  if locked then
    if not exists (
      select from pg_trigger where tgrelid = 'public.events'::regclass
        and tgname = 'pulse_validate_event_write' and tgenabled = 'O'
    ) then
      raise exception 'Unexpected event trigger configuration';
    end if;
    alter table public.events disable trigger pulse_validate_event_write;
  end if;
  update public.events set seats = replacement, "updatedAt" = clock_timestamp()
  where id = target and "startsAt" > clock_timestamp() returning seats into strict saved;
  if locked then
    alter table public.events enable trigger pulse_validate_event_write;
  end if;
  if saved is distinct from replacement then
    raise exception 'Seat verification failed';
  end if;
  raise notice 'Updated % to 12,000 seats', target;
end;
$impact$;`);
