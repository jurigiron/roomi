import { PageHeader } from '@/components/ui';
import { AmenityBoard } from '@/features/amenities/AmenityBoard';
import { AnnouncementsBoard } from '@/features/community/AnnouncementsBoard';
import { ChatBoard } from '@/features/community/ChatBoard';
import { IncidentBoard } from '@/features/community/IncidentBoard';
import { ParkingBoard } from '@/features/parking/ParkingBoard';

export const HomeParqueos = () => (<><PageHeader eyebrow="Función 08 · Parqueos" title="Parqueos de visita a la vista" subtitle="Disponibilidad según la fuente que administre los espacios. Siempre se muestra el estado y la última actualización." /><ParkingBoard /></>);
export const HomeAmenidades = () => (<><PageHeader eyebrow="Función 03 · Amenidades" title="Reservar sin confusiones" subtitle="Calendario visible, reglas del edificio, confirmaciones y cancelaciones en un mismo lugar." /><AmenityBoard /></>);
export const HomeAnuncios = () => (<><PageHeader eyebrow="Función 10 · Anuncios" title="Comunicados oficiales" subtitle="Información de administración: cortes, mantenimientos, asambleas, cambios de horario y avisos." /><AnnouncementsBoard /></>);
export const HomeChat = () => (<><PageHeader eyebrow="Función 11 · Chat administrativo" title="Habla con administración" subtitle="Canal de convivencia del edificio y conversación directa. Separado del marketplace de vecinos." /><ChatBoard /></>);
export const HomeIncidentes = () => (<><PageHeader eyebrow="Función 12 · Incidentes" title="Reporta y da seguimiento" subtitle="Categoría, ubicación, evidencia y prioridad. Cada cambio queda en la línea de tiempo." /><IncidentBoard /></>);
