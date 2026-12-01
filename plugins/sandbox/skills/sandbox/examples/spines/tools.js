const tools = [
  { name: "shelf", description: "Read books, readers and bookmarks.", kind: "read", inputs: {},
    run(data) { return data.books; } },
  { name: "bookmark", description: "Move a reader’s bookmark.", kind: "change", inputs: {"id":"string","reader":"string","page":"string"},
    run(data, {id, reader, page}) {
      const row = data.books.find(row => row.id === id);
      if (!row) throw Error("Choose a current entry.");
      return Object.assign(row, {reader, page});
    } },
  { name: "shelve", description: "Shelve a book.", kind: "change", inputs: {"title":"string","reader":"string","page":"string"},
    run(data, args) {
      if (!args.title.trim()) throw Error("Enter a name.");
      let n = data.books.length + 1;
      while (data.books.some(row => row.id === "r"+n)) n++;
      const row = {id: "r"+n, ...args};
      data.books.push(row);
      return row;
    } }
];
