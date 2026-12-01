const tools = [
  { name: "departures", description: "Read the riders and departures.", kind: "read", inputs: {},
    run(data) { return data.rides; } },
  { name: "retime", description: "Move a rider to a departure and stop.", kind: "change", inputs: {"id":"string","stop":"string","time":"string"},
    run(data, {id, stop, time}) {
      const row = data.rides.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {stop, time});
    } },
  { name: "issue_ticket", description: "Issue a ticket.", kind: "change", inputs: {"rider":"string","stop":"string","time":"string"},
    run(data, args) {
      if (!args.rider.trim()) throw Error("Enter a name.");
      let n = data.rides.length + 1;
      while (data.rides.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.rides.push(row);
      return row;
    } }
];
