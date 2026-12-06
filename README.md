# Finanzas del Hogar

Aplicación web gratuita y privada para monitorear **todos los gastos e ingresos familiares** en USD (`$`), diseñada para que varios integrantes del hogar (por ejemplo, Mamá, Papá e Hijo) registren, revisen y gestionen el presupuesto mensual desde el celular o la computadora.

Usa exactamente la misma arquitectura gratuita y ligera que [calculadora-estadistica](https://github.com/moisesvillenam/calculadora-estadistica):
- **GitHub Pages** para publicar la página web gratis (HTML, CSS y JS puros, sin compilación).
- **Supabase (plan gratuito)** para la base de datos PostgreSQL compartida, cuentas privadas y seguridad por filas (RLS).
- **Google Apps Script (100% gratis)** en Gmail para leer automáticamente los correos de alertas de consumo de tarjeta de crédito y registrarlos en el hogar.

## Qué incluye

- **Resumen del mes:** ingresos, gastos, saldo disponible, consumos con tarjeta, alertas automáticas, gráfico de dona por categoría, comparación por integrante y evolución de los últimos 6 meses.
- **Movimientos (gastos e ingresos):** registro rápido, edición, filtros por persona/categoría/método de pago, búsqueda y exportación a CSV (Excel).
- **Presupuestos mensuales:** límite por categoría con alertas visuales al 80% y al 100%.
- **Gastos fijos recurrentes:** lista de cuentas mensuales (alquiler, luz, agua, internet, celulares, etc.) con botón **Pagar** en 1 clic que registra el monto real del mes.
- **Tarjetas y lector automático de Gmail:** bandeja de consumos detectados automáticamente para revisar/aprobar categoría, resumen por tarjeta y un **probador en vivo** para pegar correos bancarios.
- **Modo local + Modo Nube:** funciona de inmediato al abrir `index.html` con datos de ejemplo locales y se conecta a Supabase cuando configures `supabase-config.js`.

## Inicio rápido

1. Abre `index.html` directamente en tu navegador (no requiere instalar nada para probarla).
2. Para activar la nube compartida entre los 3 dispositivos y el lector automático de Gmail, sigue [GUIA-CONFIGURACION.md](GUIA-CONFIGURACION.md).

## Estructura del proyecto

```text
gastos-familiares/
├── index.html                    # Interfaz principal (celular y escritorio)
├── styles.css                    # Estilos responsivos
├── supabase-config.js            # URL y clave publicable de Supabase
├── js/
│   ├── categories.js             # Categorías, métodos de pago y formato USD
│   ├── email-parser.js           # Detector de correos bancarios y ejemplos
│   ├── gmail-script-builder.js   # Generador en 1 clic del script para el Gmail del esposo
│   ├── charts.js                 # Gráficos SVG puros sin dependencias externas
│   ├── store.js                  # Almacenamiento local + cliente Supabase Auth/REST
│   └── app.js                    # Lógica de todas las vistas y formularios
├── supabase/
│   └── schema.sql                # Tablas, RLS por hogar y RPC seguro para Gmail
├── automation/
│   └── gmail-card-reader.gs      # Script gratuito de Google Apps Script para Gmail
└── GUIA-CONFIGURACION.md         # Paso a paso completo (Supabase, GitHub Pages y Gmail)
```
