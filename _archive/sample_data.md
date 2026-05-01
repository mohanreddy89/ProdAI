# Sample Data for Cursor for PM

## Customer Feedback (paste one per line in "Bulk Paste" or add individually)

```
The export button is really hard to find — spent 10 minutes looking for it.
I need dark mode, my eyes hurt after long sessions.
The onboarding flow is confusing, I didn't know where to start.
Can you add Slack integration? Our team lives in Slack.
Search is too slow when we have more than 500 tickets.
The mobile experience is broken — buttons are too small to tap.
I love the AI summaries but they sometimes miss the key point.
Would love a Kanban view in addition to the list view.
Notifications are overwhelming — I need more control over what I get.
The CSV export doesn't include all columns, missing the priority field.
Auto-save would be amazing, I lost my work twice already.
Please add keyboard shortcuts for power users.
The filters don't persist between sessions, super annoying.
Dashboard loading takes 8+ seconds on our company's network.
I'd pay more for SSO / SAML support, it's a blocker for enterprise.
The roadmap view is great but I can't share it with stakeholders easily.
Comments on tickets get buried — needs better threading.
Bulk editing tickets would save us hours every week.
Why is there no undo? I accidentally deleted a whole sprint.
The API docs are outdated, several endpoints described don't exist anymore.
```

---

## Jira Tickets

| Title | ID | Priority | Description |
|---|---|---|---|
| SSO / SAML support | PM-106 | High | Blocker for 3 enterprise prospects. Required for security compliance. |
| Improve search performance | PM-102 | High | Search latency >3s for orgs with 500+ tickets. Affects enterprise accounts. |
| Mobile responsive fixes | PM-107 | High | CTA buttons too small on iOS Safari. Several bug reports this month. |
| Auto-save drafts | PM-108 | High | Users losing unsaved ticket edits on accidental navigation. |
| Add dark mode | PM-101 | Medium | Multiple users requested dark/light theme toggle. High churn risk. |
| Persistent filters | PM-104 | Medium | Filters reset on page reload. Users expect them to persist per session. |
| Undo / redo actions | PM-109 | Medium | No way to recover accidentally deleted sprints or tickets. |
| Shareable roadmap links | PM-110 | Medium | PMs want to share read-only roadmap view with non-user stakeholders. |
| Slack integration | PM-103 | Low | Allow two-way sync between PM tool and Slack channels. |
| CSV export — missing columns | PM-105 | Low | Priority and assignee fields absent from CSV export. |

---

## How to use this data

1. **Individual feedback** — copy any line from the feedback list and paste it into the "What did the customer say?" text area, optionally add a customer name (e.g. `Acme Corp`).
2. **Bulk paste** — copy the entire feedback block (lines only, no backticks) and paste into the "Paste feedback" bulk input area.
3. **Jira tickets** — add each row manually via the Jira Tickets form using the Title, ID, and Description columns above.
4. Switch to the **Analyse** tab, pick an analysis type, and run the AI.
