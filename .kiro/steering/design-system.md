# Sistema de diseño

## Paleta (solo estos colores; tokens en `src/styles/tokens.css`)
Salvia `#748567` · Café `#70452F` · Bosque `#203D34` · Marfil `#F5F1E6` · Arena `#DAB28D` · Terracota `#BB6D52`. Se permiten tintes derivados con `color-mix` sobre estos tokens.
Texto de lectura: bosque sobre marfil. Salvia, arena y terracota como superficies o acentos; verificar contraste en texto pequeño.

## Tipografía
Manrope (títulos), DM Sans (lectura, formularios, datos). Locales vía @font-face. Nunca CDN.

## Marca
SVG originales (logotipo principal sobre claro, inverso sobre oscuro; isotipo ≥24 px). No redibujar, deformar ni sustituir por texto.

## Estilo
Minimalista, arquitectónico, mucho espacio en blanco, tarjetas sobrias (borde fino, sin sombras fuertes), sin gradientes llamativos, sin emojis como iconografía (usar lucide). Animaciones breves y con función.
Cada módulo usa su composición propia (calendario, mapa, cronograma, diagrama, tabla). No repetir la misma cuadrícula de tarjetas.

## Componentes base (`components/ui`)
Button, Card, Badge, Field/Input/Select/Textarea, Modal, Tabs, Stat, Progress, EmptyState, PageHeader, Toast, ConfirmDialog.
Estados: disponible=salvia, ocupado=bosque, reservado=arena, no confirmado=gris cálido rayado, alerta=terracota.
