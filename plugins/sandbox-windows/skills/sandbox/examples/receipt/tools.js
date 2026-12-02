const tools = [
  { name: "balances", description: "Read canteen orders and balances.", kind: "read", inputs: {},
    run(data) { return data.tabs; } },
  { name: "revise_tab", description: "Update a meal and its balance in rupees.", kind: "change", inputs: {"id":"string","meal":"string","amount":"number"},
    run(data, {id, meal, amount}) {
      const row = data.tabs.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      if (amount < 0) throw Error("Enter a positive balance or zero.");
      return Object.assign(row, {meal, amount});
    } },
  { name: "add_tab", description: "Add a tab.", kind: "change", inputs: {"person":"string","meal":"string","amount":"number"},
    run(data, args) {
      if (args.amount < 0) throw Error("Enter a positive balance or zero.");
      if (!args.person.trim()) throw Error("Enter a name.");
      let n = data.tabs.length + 1;
      while (data.tabs.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.tabs.push(row);
      return row;
    } }
];
