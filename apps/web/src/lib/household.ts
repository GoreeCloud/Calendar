import zone from '../../../../tests/desk_zone.ics?raw';
import { dayText, parts, weekOf, type Day } from './dates.ts';

// An invented household. Nobody in it is real, and it is made anew around today each time.
export type Person = { id: string; tone: string; who: 'person' | 'all' | 'calendar' };
export const people: Person[] = [
  { id: 'Robin', tone: 'violet', who: 'person' }, { id: 'Sam', tone: 'teal', who: 'person' }, { id: 'Mia', tone: 'orange', who: 'person' }, { id: 'Everyone', tone: 'pink', who: 'all' },
  { id: 'School', tone: 'blue', who: 'calendar' }, { id: 'Holidays', tone: 'gray', who: 'calendar' }
];
export { zone };
export const ME = 'Robin';

export function household(today: Day): Map<string, string> {
  const sunday = weekOf(today), files = new Map<string, string[]>(people.map((p) => [p.id, []])); let n = 0;
  const at = (day: number, time: string) => `${dayText(sunday + day)}T${time}00`;
  const put = (owner: string, lines: string[]) => files.get(owner)!.push(['BEGIN:VEVENT', `UID:invented-${++n}`, ...lines, 'END:VEVENT', ''].join('\r\n'));
  // `day` counts from the Sunday of this week.
  const plan = (owner: string, title: string, day: number, from: string, to: string, place = '', rule = '') =>
    put(owner, [`SUMMARY:${title}`, ...(place ? [`LOCATION:${place}`] : []), `DTSTART;TZID=America/Chicago:${at(day, from)}`, `DTEND;TZID=America/Chicago:${at(day, to)}`, ...(rule ? [`RRULE:${rule}`] : [])]);
  const days = (owner: string, title: string, day: number, count: number, free = false) =>
    put(owner, [`SUMMARY:${title}`, `DTSTART;VALUE=DATE:${dayText(sunday + day)}`, `DTEND;VALUE=DATE:${dayText(sunday + day + count)}`, ...(free ? ['TRANSP:TRANSPARENT'] : [])]);

  plan('Robin', 'Team call', -27, '0900', '1000', '', 'FREQ=WEEKLY;BYDAY=MO,TH;COUNT=24');
  plan('Robin', 'Review', -12, '1000', '1130', '', 'FREQ=WEEKLY;INTERVAL=2;COUNT=12');
  plan('Robin', 'Long run', 0, '0800', '0930', 'Lake path'); plan('Robin', 'Call Lee', 5, '1200', '1300');
  days('Robin', 'Robin in Denver', -5, 3);
  plan('Sam', 'Dentist', -6, '0900', '1000'); plan('Sam', 'Lunch with Jo', 0, '1200', '1330', 'Corner Cafe'); plan('Sam', 'Vet', 3, '0900', '1000', 'Dr. Bell');
  plan('Sam', 'Haircut', 4, '1100', '1200'); plan('Sam', 'Yoga', -12, '1800', '1900', '', 'FREQ=WEEKLY;INTERVAL=2;COUNT=12'); plan('Sam', 'Book club', 9, '1900', '2100', 'Library');
  plan('Mia', 'Piano', -25, '1600', '1700', '', 'FREQ=WEEKLY;COUNT=24'); plan('Mia', 'Swim', -27, '1600', '1730', 'Pool', 'FREQ=WEEKLY;COUNT=24'); plan('Mia', 'Swim', 5, '1700', '1830', 'Pool');
  plan('Mia', 'Art show', 4, '1400', '1600', 'Maple Street School\\, main hall'); days('Mia', 'Mia at camp', 17, 3);
  plan('Everyone', 'Movie night', -2, '1900', '2100', 'At home'); plan('Everyone', 'Taco night', 4, '1830', '1930', 'At home'); plan('Everyone', 'Birthday', 20, '1400', '1700', 'At home');
  days('Everyone', 'Ski weekend', 6, 3); days('Everyone', 'Grandma visits', 12, 3);
  days('School', 'No school', 8, 1, true);
  put('Holidays', ['SUMMARY:New Year’s Day', `DTSTART;VALUE=DATE:${parts(today).year - 1}0101`, 'RRULE:FREQ=YEARLY;COUNT=4', 'TRANSP:TRANSPARENT']);
  return new Map([...files].map(([owner, events]) => [owner, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//GoreeCloud//Calendar demo//EN\r\n${events.join('')}END:VCALENDAR\r\n`]));
}
