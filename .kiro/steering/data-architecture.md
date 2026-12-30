# Arquitectura de datos

Flujo: `pipeline/generate.py` (semilla fija) → `data/raw/*.csv` → DuckDB (`sql/staging`) → controles de calidad → `sql/marts` (dimensional) → `sql/semantic` (KPIs y cubos) → JSON en `data/exports/` y `frontend/public/data/`.

## Dimensiones
dim_date, dim_organization, dim_project, dim_tower, dim_unit, dim_unit_type, dim_customer, dim_supplier, dim_product, dim_service, dim_technician, dim_amenity, dim_channel.

## Hechos (grano)
- fact_sales: una venta por unidad.
- fact_sales_funnel: un prospecto (lead) con fechas de etapa.
- fact_payments: una cuota o pago por venta.
- fact_construction_progress: unidad × partida × corte.
- fact_inspections: inspección × categoría.
- fact_bookings: una reserva de amenidad.
- fact_incidents: un incidente.
- fact_access_events: un evento (entrada, salida, denegado) de un pase.
- fact_move_requests: una solicitud de mudanza.
- fact_orders: una línea de orden.
- fact_services: una orden de trabajo.

## Reglas
- IDs estables y legibles (`P01-TN-804`). Sin datos personales reales: correos `@example.test`, teléfonos `+502 5550 xxxx`.
- Los KPIs se calculan en SQL (`sql/semantic`). El frontend solo agrega cubos (suma o razón) y no hardcodea cifras.
- Históricos = DuckDB. Cambios de la sesión = estado Zustand, mostrados de forma diferenciada.
- Toda tabla pasa `pipeline/quality.py` antes de exportar. Si falla, no se publica.
- Poblaciones separadas: prospectos, compradores, residentes.
