const clock = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23',
  weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit',
});

export function felixGreeting(now: Date) {
  const { weekday, day, month, year, hour, minute } = Object.fromEntries(
    clock.formatToParts(now).map(part => [part.type, part.value]),
  );
  const h = Number(hour);
  const greeting = h < 5 ? 'Chào bạn' : h < 11 ? 'Chào buổi sáng' :
    h < 13 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  return { greeting, date: `${weekday}, ${day}/${month}/${year}`, time: `${hour}:${minute}` };
}
