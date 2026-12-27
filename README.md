# Open Pages

A small public journal with a browser-based Markdown editor. The site is hosted on GitHub Pages; Supabase (free tier) stores posts and handles secure email-link sign-in for the owner.

## One-time setup

1. **Turn on GitHub Pages:** in this repository, open **Settings → Pages**, choose **GitHub Actions** as the build and deployment source, and save. The included workflow deploys the site on every push to `main`. The public address will be `https://abhishreeonkar-creator.github.io/`.
2. **Create a free Supabase project** at [supabase.com](https://supabase.com).
3. In Supabase, open **SQL Editor**, paste and run the contents of `supabase-setup.sql`. Replace both instances of `owner@example.com` in that file with the email you will use to sign in.
4. Open **Project Settings → API** in Supabase. Copy the **Project URL** and the **anon / publishable key** into `supabase-config.js`, and set `ownerEmail` to the same email used in the SQL policy. These values are meant for browser use; never put a `service_role` key in this public repository.
5. In Supabase **Authentication → URL Configuration**, add `https://abhishreeonkar-creator.github.io` to the allowed redirect URLs. Make sure email sign-in is enabled.
6. Commit the updated config file. After the deploy completes, open the site and choose **Write a post**. Enter the owner email and use the sign-in link sent to your inbox.

## Writing and publishing

Choose **Write a post**, sign in, write in Markdown, then choose **Publish now** or **Save as draft**. Published posts are public; drafts are visible only to the configured owner. Use the selector in the writing desk to continue editing a post.

The site reads only published content for visitors. Row-level security in `supabase-setup.sql` limits draft access and all writing operations to the configured, verified email. The browser anon/publishable key is public by design; row-level security is the access control.
