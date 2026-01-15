const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

// Helper to draw rounded rectangle
function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
}

/**
 * Generates a stats image for the given page of users.
 * @param {Array} currentStats - Array of 10 users for the current page.
 * @param {number} page - Current page number (1-based).
 * @param {Object} client - Discord client instance.
 * @param {string} title - The title of the leaderboard.
 * @param {string} countLabel - The label for the count (e.g., "claim", "ekip").
 * @returns {Buffer} - PNG Image Buffer.
 */
async function generateStatsImage(currentStats, page, client, title, countLabel) {
    const width = 1000;
    const height = 500; // Adjust as needed
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#0f0f0f'; // Dark background
    ctx.fillRect(0, 0, width, height);

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px Sans'; // Use system font or register one
    ctx.textAlign = 'center';
    ctx.fillText(title || 'LİDER TABLOSU', width / 2, 50);

    // Columns Configuration
    const colWidth = 480;
    const rowHeight = 70;
    const startY = 100;
    const col1X = 10;
    const col2X = 510; // 500 + 10 padding

    const startIndex = (page - 1) * 10; // e.g., Page 1 starts at 0, Page 2 at 10

    for (let i = 0; i < currentStats.length; i++) {
        const stat = currentStats[i];
        const userIndex = startIndex + i + 1; // 1-based rank

        // Determine column and row
        const isSecondCol = i >= 5;
        const colX = isSecondCol ? col2X : col1X;
        const rowInCol = isSecondCol ? i - 5 : i;
        const y = startY + (rowInCol * (rowHeight + 10));

        // Draw Card Background
        ctx.fillStyle = '#1a1a1a';
        ctx.strokeStyle = '#2a2a2a';
        ctx.lineWidth = 1;
        drawRoundedRect(ctx, colX, y, colWidth, rowHeight, 15);

        // Fetch User
        let user;
        try {
            user = await client.users.fetch(stat._id).catch(() => null);
        } catch (e) { }

        const username = user ? user.username : (stat.username || 'Unknown User'); // Fallback if name saved in DB
        const avatarUrl = user ? user.displayAvatarURL({ extension: 'png', forceStatic: true, size: 64 }) : null;

        // Draw Avatar (Circle)
        if (avatarUrl) {
            try {
                const avatar = await loadImage(avatarUrl);
                ctx.save();
                ctx.beginPath();
                ctx.arc(colX + 40, y + 35, 25, 0, Math.PI * 2, true);
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(avatar, colX + 15, y + 10, 50, 50);
                ctx.restore();
            } catch (e) {
                // Fallback circle if avatar fails
                ctx.fillStyle = '#555';
                ctx.beginPath();
                ctx.arc(colX + 40, y + 35, 25, 0, Math.PI * 2, true);
                ctx.fill();
            }
        }

        // Draw Username
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px Sans';
        ctx.textAlign = 'left';
        ctx.fillText(username, colX + 80, y + 30);

        // Draw Ticket Count
        ctx.fillStyle = '#aaaaaa';
        ctx.font = '16px Sans';
        ctx.fillText(`${stat.count} ${countLabel}`, colX + 80, y + 55);

        // Draw Rank #
        ctx.fillStyle = i < 3 && page === 1 ? '#ffcc00' : '#ffffff'; // Top 3 logic for first page only? Or top 3 globally. Top 3 globally is better.
        // Global rank logic:
        if (userIndex === 1) ctx.fillStyle = '#ffd700'; // Gold
        else if (userIndex === 2) ctx.fillStyle = '#c0c0c0'; // Silver
        else if (userIndex === 3) ctx.fillStyle = '#cd7f32'; // Bronze
        else ctx.fillStyle = '#ffffff';

        ctx.font = 'bold 24px Sans';
        ctx.textAlign = 'right';
        ctx.fillText(`#${userIndex}`, colX + colWidth - 20, y + 45);
    }

    return canvas.toBuffer();
}

module.exports = { generateStatsImage };
