import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import numpy as np

# Data
categories = ['Smoke\nTests', 'Integration\nTests', 'Mobile\nTests']
counts = [10, 24, 5]
total = sum(counts)
colors = ['#4A90D9', '#7ED321', '#F5A623']

fig, ax = plt.subplots(figsize=(8, 5))

bars = ax.bar(categories, counts, color=colors, edgecolor='#2E6BA6', linewidth=1.5, width=0.55)

# Add count labels on bars
for bar, count in zip(bars, counts):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.4,
            f'{count} tests\n(100% passing)',
            ha='center', va='bottom', fontsize=11, fontweight='bold', color='#333')

# Total annotation
ax.annotate(f'Total: {total} tests — 100% passing',
            xy=(0.5, 0.92), xycoords='axes fraction',
            ha='center', va='top', fontsize=13, fontweight='bold',
            color='#2E6BA6',
            bbox=dict(boxstyle='round,pad=0.4', facecolor='#E8F4FD', edgecolor='#4A90D9', linewidth=1.5))

ax.set_ylabel('Number of Tests', fontsize=12, fontweight='bold')
ax.set_title('Figure 5.1 — Test Coverage Summary', fontsize=14, fontweight='bold', pad=15)
ax.set_ylim(0, max(counts) + 6)
ax.spines['top'].set_visible(False)
ax.spines['right'].set_visible(False)
ax.tick_params(axis='x', labelsize=11)
ax.tick_params(axis='y', labelsize=10)

legend_patches = [mpatches.Patch(color=c, label=l) for c, l in zip(colors, categories)]
ax.legend(handles=legend_patches, loc='upper left', fontsize=10, framealpha=0.9)

plt.tight_layout()
plt.savefig('C:/Local-Aid/docs/diagrams/fig-5-1-test-coverage.png', dpi=200, bbox_inches='tight')
plt.close()
print("fig-5-1-test-coverage.png generated successfully.")
