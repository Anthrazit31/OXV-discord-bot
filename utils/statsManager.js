const fs = require('fs');
const path = require('path');
const Ticket = require('../models/ticket');
const Team = require('../models/team');

const dataDir = path.join(__dirname, '../data');
const ticketStatsFile = path.join(dataDir, 'ticketStats.json');
const teamStatsFile = path.join(dataDir, 'teamStats.json');

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir);
}

class StatsManager {
    static async init() {
        if (!fs.existsSync(ticketStatsFile)) {
            console.log('Ticket istatistik dosyası bulunamadı, veritabanından oluşturuluyor...');
            await this.migrateTicketStats();
        }

        if (!fs.existsSync(teamStatsFile)) {
            console.log('Ekip istatistik dosyası bulunamadı, veritabanından oluşturuluyor...');
            await this.migrateTeamStats();
        }
    }

    static async migrateTicketStats() {
        try {
            const stats = await Ticket.aggregate([
                { $match: { claimedBy: { $exists: true, $ne: null } } },
                { $group: { _id: "$claimedBy", count: { $sum: 1 } } }
            ]);

            const data = {};
            stats.forEach(s => {
                data[s._id] = { count: s.count };
            });

            fs.writeFileSync(ticketStatsFile, JSON.stringify(data, null, 2));
            console.log('Ticket istatistikleri başarıyla göç edildi.');
        } catch (error) {
            console.error('Ticket istatistikleri göç edilirken hata:', error);
            fs.writeFileSync(ticketStatsFile, JSON.stringify({}, null, 2));
        }
    }

    static async migrateTeamStats() {
        try {
            const teams = await Team.find({});
            const data = {};

            teams.forEach(team => {
                const userId = team.createdBy;
                if (!data[userId]) {
                    data[userId] = { count: 0, teams: [] };
                }
                data[userId].count++;
                data[userId].teams.push({
                    name: team.teamName,
                    date: team.createdAt
                });
            });

            fs.writeFileSync(teamStatsFile, JSON.stringify(data, null, 2));
            console.log('Ekip istatistikleri başarıyla göç edildi.');
        } catch (error) {
            console.error('Ekip istatistikleri göç edilirken hata:', error);
            fs.writeFileSync(teamStatsFile, JSON.stringify({}, null, 2));
        }
    }

    // --- TICKET METHODS ---

    static addTicketClaim(userId) {
        let data = {};
        try {
            if (fs.existsSync(ticketStatsFile)) {
                data = JSON.parse(fs.readFileSync(ticketStatsFile));
            }
        } catch (e) { }

        if (!data[userId]) {
            data[userId] = { count: 0 };
        }
        data[userId].count++;

        fs.writeFileSync(ticketStatsFile, JSON.stringify(data, null, 2));
    }

    static getTicketLeaderboard() {
        let data = {};
        try {
            if (fs.existsSync(ticketStatsFile)) {
                data = JSON.parse(fs.readFileSync(ticketStatsFile));
            }
        } catch (e) { }

        const leaderboard = Object.entries(data)
            .map(([userId, stats]) => ({ _id: userId, count: stats.count }))
            .sort((a, b) => b.count - a.count);

        return leaderboard;
    }

    // --- TEAM METHODS ---

    static addTeamCreation(userId, teamName) {
        let data = {};
        try {
            if (fs.existsSync(teamStatsFile)) {
                data = JSON.parse(fs.readFileSync(teamStatsFile));
            }
        } catch (e) { }

        if (!data[userId]) {
            data[userId] = { count: 0, teams: [] };
        }
        data[userId].count++;
        data[userId].teams.push({
            name: teamName,
            date: new Date()
        });

        fs.writeFileSync(teamStatsFile, JSON.stringify(data, null, 2));
    }

    static getTeamLeaderboard() {
        let data = {};
        try {
            if (fs.existsSync(teamStatsFile)) {
                data = JSON.parse(fs.readFileSync(teamStatsFile));
            }
        } catch (e) { }

        const leaderboard = Object.entries(data)
            .map(([userId, stats]) => ({ _id: userId, count: stats.count }))
            .sort((a, b) => b.count - a.count);

        return leaderboard;
    }

    static getUserTeamStats(userId) {
        try {
            if (fs.existsSync(teamStatsFile)) {
                const data = JSON.parse(fs.readFileSync(teamStatsFile));
                return data[userId] || null;
            }
        } catch (e) { }
        return null;
    }

    // --- RESET METHODS ---

    static resetTicketStats() {
        try {
            fs.writeFileSync(ticketStatsFile, JSON.stringify({}, null, 2));
            console.log('Ticket istatistikleri sıfırlandı.');
            return true;
        } catch (error) {
            console.error('Ticket istatistikleri sıfırlanırken hata:', error);
            return false;
        }
    }

    static resetTeamStats() {
        try {
            fs.writeFileSync(teamStatsFile, JSON.stringify({}, null, 2));
            console.log('Ekip istatistikleri sıfırlandı.');
            return true;
        } catch (error) {
            console.error('Ekip istatistikleri sıfırlanırken hata:', error);
            return false;
        }
    }
}

module.exports = StatsManager;
