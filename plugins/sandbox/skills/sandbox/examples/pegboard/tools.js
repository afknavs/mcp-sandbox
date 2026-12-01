const tools = [
  { name: "on_board", description: "List the things and borrowers.", kind: "read", inputs: {},
    run(data) { return data.things; } },
  { name: "lend", description: "Lend a thing or clear its borrower to return it.", kind: "change", inputs: {"id":"string","person":"string","due":"string"},
    run(data, {id, person, due}) {
      const row = data.things.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {person, due});
    } },
  { name: "add_thing", description: "Add a thing.", kind: "change", inputs: {"thing":"string","person":"string","due":"string"},
    run(data, args) {
      if (!args.thing.trim()) throw Error("Enter a name.");
      let n = data.things.length + 1;
      while (data.things.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.things.push(row);
      return row;
    } }
];
