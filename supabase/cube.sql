-- Optional extension after schema.sql. Per-order facts support category allocation and distinct counts.
begin;
create or replace function public.dashboard_cube_sales()
returns jsonb language sql stable security invoker set search_path = ''
as $$
 with lines as (
  select i.order_id,jsonb_agg(jsonb_build_object('category',p.category,'name',i.product_name,
     'price',i.unit_price,'qty',i.qty) order by i.id) as items
  from public.order_items i left join public.products p on p.id=i.product_id group by i.order_id
 ), facts as (
  select o.id, o.status, o.organization_id as "organizationId", o.order_date as date,
    case when (o.created_at at time zone 'Asia/Manila')::date = o.order_date
      then extract(hour from o.created_at at time zone 'Asia/Manila')::int end as hour,
    o.customer_id as "customerId", o.total, coalesce(l.items,'[]'::jsonb) as items
  from public.orders o left join lines l on l.order_id=o.id
 )
 select case when auth.jwt()->'app_metadata'->>'role'='super_admin'
 then coalesce((select jsonb_agg(f) from facts f),'[]'::jsonb) else null end
$$;
revoke execute on function public.dashboard_cube_sales() from public,anon;
grant execute on function public.dashboard_cube_sales() to authenticated;
commit;
