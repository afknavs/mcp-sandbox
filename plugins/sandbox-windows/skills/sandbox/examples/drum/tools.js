const tools = [
  { name: "wash_slots", description: "Read wash times and bookings.", kind: "read", inputs: {},
    run(data) { return data.cycles; } },
  { name: "book_cycle", description: "Book or clear a wash time.", kind: "change", inputs: {"id":"string","person":"string","load":"string"},
    run(data, {id, person, load}) {
      const row = data.cycles.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {person, load});
    } },
  { name: "add_slot", description: "Add a slot.", kind: "change", inputs: {"slot":"string","person":"string","load":"string"},
    run(data, args) {
      if (!args.slot.trim()) throw Error("Enter a name.");
      let n = data.cycles.length + 1;
      while (data.cycles.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.cycles.push(row);
      return row;
    } }
];
