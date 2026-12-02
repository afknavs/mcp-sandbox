const tools = [
  { name: "night_stops", description: "Read the places open late and their hours.", kind: "read", inputs: {},
    run(data) { return data.stops; } },
  { name: "mark_stop", description: "Change the hours and note for a place.", kind: "change", inputs: {"id":"string","until":"string","note":"string"},
    run(data, {id, until, note}) {
      const row = data.stops.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {until, note});
    } },
  { name: "pin_place", description: "Pin a place.", kind: "change", inputs: {"place":"string","until":"string","note":"string"},
    run(data, args) {
      if (!args.place.trim()) throw Error("Enter a name.");
      let n = data.stops.length + 1;
      while (data.stops.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.stops.push(row);
      return row;
    } }
];
