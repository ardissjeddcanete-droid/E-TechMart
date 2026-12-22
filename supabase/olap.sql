-- Apply separately after schema.sql. Requires a trusted Supabase Auth app_metadata role.
-- Return one JSON result to avoid truncating the series at the REST row limit.
begin;
create or replace function public.dashboard_sales()
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with quantities as (
    select order_id, sum(qty) as units from public.order_items group by order_id
  ), facts as (
    select o.organization_id as "organizationId", o.order_date as date,
      case when (o.created_at at time zone 'Asia/Manila')::date = o.order_date
        then extract(hour from o.created_at at time zone 'Asia/Manila')::int end as hour,
      o.customer_id as "customerId", sum(o.total) as total,
      count(*) as count, sum(coalesce(q.units, 0)) as units
    from public.orders o left join quantities q on q.order_id = o.id
    where o.status <> 'Cancelled'
    group by 1,2,3,4
  )
  select case when auth.jwt()->'app_metadata'->>'role' = 'super_admin'
    then coalesce((select jsonb_agg(f) from facts f), '[]'::jsonb)
    else null end
$$;
revoke execute on function public.dashboard_sales() from public, anon;
grant execute on function public.dashboard_sales() to authenticated;
commit;
