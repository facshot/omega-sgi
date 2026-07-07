-- Order status state machine: pending -> preparing -> ready -> delivered,
-- with cancelled reachable only from pending/preparing and only by kitchen/owner.
-- Every transition (including the initial insert) is logged to order_events.
--
-- Callers identify the acting actor by setting the `app.current_actor` session
-- variable before the insert/update, e.g. `select set_config('app.current_actor',
-- 'kitchen', true)`. It defaults to 'customer' on insert and 'system' on update
-- when unset, since those are the callers that have no reason to set it today.

create function private.enforce_order_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  transition_allowed boolean;
  acting_actor text;
begin
  if new.status = old.status then
    return new;
  end if;

  transition_allowed := case old.status
    when 'pending' then new.status in ('preparing', 'cancelled')
    when 'preparing' then new.status in ('ready', 'cancelled')
    when 'ready' then new.status = 'delivered'
    else false
  end;

  if not transition_allowed then
    raise exception 'Invalid order status transition: % -> %', old.status, new.status;
  end if;

  acting_actor := coalesce(nullif(current_setting('app.current_actor', true), ''), 'system');

  if new.status = 'cancelled' and acting_actor not in ('kitchen', 'owner') then
    raise exception 'Only kitchen or owner can cancel an order';
  end if;

  insert into order_events (order_id, restaurant_id, from_status, to_status, actor)
  values (new.id, new.restaurant_id, old.status, new.status, acting_actor);

  return new;
end;
$$;

create trigger orders_enforce_status_transition
  before update of status on public.orders
  for each row execute function private.enforce_order_status_transition();

create function private.log_order_creation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into order_events (order_id, restaurant_id, from_status, to_status, actor)
  values (
    new.id,
    new.restaurant_id,
    null,
    new.status,
    coalesce(nullif(current_setting('app.current_actor', true), ''), 'customer')
  );
  return new;
end;
$$;

create trigger orders_log_creation
  after insert on public.orders
  for each row execute function private.log_order_creation();
