const tools = [
  { name: "floor_plan", description: "Read the print studio seating plan.", kind: "read", inputs: {},
    run(data) { return data.stools; } },
  { name: "seat_artist", description: "Assign a stool and a print.", kind: "change", inputs: {"id":"string","artist":"string","work":"string"},
    run(data, {id, artist, work}) {
      const row = data.stools.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {artist, work});
    } },
  { name: "add_stool", description: "Add a stool.", kind: "change", inputs: {"seat":"string","artist":"string","work":"string"},
    run(data, args) {
      if (!args.seat.trim()) throw Error("Enter a name.");
      let n = data.stools.length + 1;
      while (data.stools.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.stools.push(row);
      return row;
    } }
];
