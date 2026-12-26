const ZONE = 'Asia/Ho_Chi_Minh';
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Dates in Vietnam time, whatever the operator's machine is set to. */
export function useWhen() {
  return (iso: string, withTime = true) => {
    const date = new Date(iso);
    const day = dateFormat.format(date);
    return withTime ? `${timeFormat.format(date)} ${day}` : day;
  };
}
