const tools = [
  { name: "mix", description: "Read the soundcheck mix.", kind: "read", inputs: {},
    run(data) { return data.channels; } },
  { name: "set_level", description: "Set a channel’s instrument and level.", kind: "change", inputs: {"id":"string","part":"string","level":"string"},
    run(data, {id, part, level}) {
      const row = data.channels.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {part, level});
    } },
  { name: "patch_in", description: "Patch in a player.", kind: "change", inputs: {"player":"string","part":"string","level":"string"},
    run(data, args) {
      if (!args.player.trim()) throw Error("Enter a name.");
      let n = data.channels.length + 1;
      while (data.channels.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.channels.push(row);
      return row;
    } }
];
