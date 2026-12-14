# Upload or update with authorization

Use Node 24 and run the bundled CLI from the same game project directory for each command. Use the trusted ShortGame origin that supplied the Skill, or its loopback origin for a local run.

1. Prepare and playtest the ZIP, listing, cover, and optional screenshots and gameplay video. For preparation alone, return the verified files and paths without requesting account access.
2. When the owner requests an upload, start the pairing and stage the files in one command:

```sh
node <skill>/scripts/manage.mjs login <origin> [existing-project-id] --upload /absolute/path/to/listing.json
```

Use the exact project ID from the owner's management URL for an existing game. Omit it for one new draft. Show the owner the printed verification URL and matching code. Open the link if your browser tools support it. The owner signs in to ShortGame and approves in their own browser. Keep the CLI process running. It polls and continues the upload after approval. The credential stays in a private user configuration file scoped to this game directory, origin and project. Keep credentials out of chat, project files and archives. The owner can revoke the seven-day grant on the authorization page.

3. For an already authorized project, continue staging with:

```sh
node <skill>/scripts/manage.mjs upload <origin> /absolute/path/to/listing.json
```

The response contains the staged version. An existing public game keeps its live version and listing until release. To authorize first for a later command, run `login <origin> [existing-project-id]` without `--upload`.

4. Publish the exact staged version only when the owner requests publication:

```sh
node <skill>/scripts/manage.mjs publish <origin> <project-id> <staged-version-id>
```

Report the returned slug and version. If a newer upload superseded the staged version, identify the conflict with the owner before attempting publication.
