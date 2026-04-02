"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.addMember = exports.updateRatios = exports.calculateShares = exports.distributeTokens = exports.expireMiningSessions = exports.settleMining = exports.startMining = exports.claimCheckin = exports.claimDailyLogin = void 0;
const admin = __importStar(require("firebase-admin"));
admin.initializeApp();
// Re-export all cloud functions
var claimRewards_1 = require("./rewards/claimRewards");
Object.defineProperty(exports, "claimDailyLogin", { enumerable: true, get: function () { return claimRewards_1.claimDailyLogin; } });
Object.defineProperty(exports, "claimCheckin", { enumerable: true, get: function () { return claimRewards_1.claimCheckin; } });
var settleMining_1 = require("./rewards/settleMining");
Object.defineProperty(exports, "startMining", { enumerable: true, get: function () { return settleMining_1.startMining; } });
Object.defineProperty(exports, "settleMining", { enumerable: true, get: function () { return settleMining_1.settleMining; } });
Object.defineProperty(exports, "expireMiningSessions", { enumerable: true, get: function () { return settleMining_1.expireMiningSessions; } });
var distributeTokens_1 = require("./distribution/distributeTokens");
Object.defineProperty(exports, "distributeTokens", { enumerable: true, get: function () { return distributeTokens_1.distributeTokens; } });
Object.defineProperty(exports, "calculateShares", { enumerable: true, get: function () { return distributeTokens_1.calculateShares; } });
var adminFunctions_1 = require("./admin/adminFunctions");
Object.defineProperty(exports, "updateRatios", { enumerable: true, get: function () { return adminFunctions_1.updateRatios; } });
Object.defineProperty(exports, "addMember", { enumerable: true, get: function () { return adminFunctions_1.addMember; } });
//# sourceMappingURL=index.js.map