import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import numpy as np

objectives = [
    'Role-Based Access Control',
    'Request Lifecycle Tracking',
    'Offline Resilience',
    'Bilingual / Theming Support',
    'Direct Messaging',
    'Automated Urgency Prioritization',
    'Load-Tested Performance',
]

statuses = [
    'Fully Met',
    'Fully Met',
    'Partially Met',
    'Fully Met',
    'Partially Met',
    'Partially Met',
    'Not Yet Addressed',
]

status_colors = {
    'Fully Met': '#7ED321',
    'Partially Met': '#F5A623',
    'Not Yet Addressed': '#D0021B',
}

colors = [status_colors[s] for s in statuses]

fig, ax = plt.subplots(figsize=(10, 5))

y_pos = np.arange(len(objectives))
bars = ax.barh(y_pos, [1]*len(objectives), color=colors, edgecolor='#333', linewidth=0.8, height=0.6)

# Add status labels
for i, (obj, status) in enumerate(zip(objectives, statuses)):
    ax.text(0.5, i, status, ha='center', va='center', fontsize=11,
            fontweight='bold', color='#fff' if status != 'Not Yet Addressed' else '#fff')

ax.set_yticks(y_pos)
ax.set_yticklabels(objectives, fontsize=11)
ax.set_xlim(0, 1)
ax.set_xticks([])
ax.set_title('Figure 6.1 — Objectives Achieved vs. Outstanding', fontsize=14, fontweight='bold', pad=15)
ax.invert_yaxis()
ax.spines['top'].set_visible(False)
ax.spines['right'].set_visible(False)
ax.spines['bottom'].set_visible(False)

legend_patches = [mpatches.Patch(color=c, label=s) for s, c in status_colors.items()]
ax.legend(handles=legend_patches, loc='lower right', fontsize=10, framealpha=0.9,
          title='Status', title_fontsize=11)

plt.tight_layout()
plt.savefig('C:/Local-Aid/docs/diagrams/fig-6-1-objectives-status.png', dpi=200, bbox_inches='tight')
plt.close()
print("fig-6-1-objectives-status.png generated successfully.")
