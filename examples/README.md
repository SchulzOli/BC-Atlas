# BC Atlas examples

`warehouse-app` is a small, standalone AL project designed to exercise BC
Atlas without customer code. It contains namespaces, tables, pages, a page
extension, an interface implementation, enum-based dispatch, procedure calls,
an integration event and subscriber, record writes, and a permission set.

Generate every checked-in example from the repository root:

```sh
npm ci
npm run examples
```

The command writes three pictures of the warehouse example to
`examples/output`, each a view of the map as `bca view` draws it:

- `landscape.svg` shows how it works: the screens, the logic, and the data;
- `information.svg` shows the tables and the code that reads and writes them;
- `usage.svg` shows the pages and what they show.

It writes the [documentation of the warehouse example](./docs/warehouse-app/README.md)
as `bca docs` does: the pages of the system, and in `guides/` the
[user guides](./docs/warehouse-app/guides/index.md) from the AL UI tests in
`WarehouseUITests.al`, using real captions and tooltips from the app, as
Markdown and as a single [HTML file](./docs/warehouse-app/guides/index.html).
The app's `Translations` folder contains a German XLIFF file; try
`--language de-DE` to see translated output.

`purchasing-app` is a purchase request process over several roles: request,
release, approve, order, with its AL UI tests in `processes`.

`multi-app` is a workspace with three apps that depend on each other, one of
them without declaring it. The repository and one app have a README, which
the pages take over. `npm run examples` writes its
[documentation](./docs/multi-app/README.md):

```sh
node src/cli.js docs examples/multi-app -o examples/docs/multi-app
```

[`pipeline.yml`](./pipeline.yml) is BC Atlas in a pipeline, in three lines:
`bca check`, `bca docs --check`, and `bca export`.

Export the view of an example, draw a part of the map, or check it:

```sh
node src/cli.js export examples/warehouse-app -o warehouse.html
node src/cli.js view examples/warehouse-app --level objects --viewpoint structure --form diagram -o structure.svg
node src/cli.js view examples/warehouse-app --level objects --viewpoint cooperation -o cooperation.svg
node src/cli.js check examples/warehouse-app
```

The documentation website hosts the examples as exported apps:
[warehouse](https://schulzoli.github.io/BC-Atlas/examples/app/html/warehouse-app.html),
[multi-app](https://schulzoli.github.io/BC-Atlas/examples/app/html/multi-app.html),
and [purchasing](https://schulzoli.github.io/BC-Atlas/examples/app/html/purchasing-app.html).

The images `landscape-view.png`, `information-view.png`, and `usage-view.png` in
`docs/generated/images` are PNG renderings of the SVG files in
`examples/output`; `npm run examples` writes both.
