package com.f1draft.career;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Persistence/domain layer. HTTP endpoints are intentionally deferred until authentication is in place. */
@Service
@Transactional
public class CareerSaveService {
    public static final int CURRENT_SAVE_FORMAT_VERSION = 5;
    public static final int MAX_PAYLOAD_CHARACTERS = 10_000_000;
    private final CareerSaveRepository saves;
    private final ObjectMapper objectMapper;

    public CareerSaveService(CareerSaveRepository saves, ObjectMapper objectMapper) {
        this.saves = saves;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<CareerSave> listForOwner(UUID authenticatedOwnerId) {
        requireOwner(authenticatedOwnerId);
        return saves.findAllByOwnerPlayerIdOrderByUpdatedAtDesc(authenticatedOwnerId);
    }

    @Transactional(readOnly = true)
    public CareerSave getForOwner(UUID authenticatedOwnerId, UUID saveId) {
        requireOwner(authenticatedOwnerId);
        if (saveId == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save ID is required");
        return saves.findByIdAndOwnerPlayerId(saveId, authenticatedOwnerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Career save not found"));
    }

    public CareerSave create(UUID authenticatedOwnerId, String name, String payload) {
        requireOwner(authenticatedOwnerId);
        String normalizedName = normalizeName(name);
        String validatedPayload = validatePayload(payload);
        if (saves.existsByOwnerPlayerIdAndSaveNameIgnoreCase(authenticatedOwnerId, normalizedName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A save with this name already exists");
        }
        JsonNode root = parse(validatedPayload);
        int formatVersion = readFormatVersion(root);
        Integer year = readOptionalInt(root, "seasonYear", 1950, 2200);
        Integer round = readOptionalInt(root, "nextRound", 0, 100);
        return saves.save(new CareerSave(UUID.randomUUID(), authenticatedOwnerId, normalizedName,
                formatVersion, year, round, validatedPayload));
    }

    /** expectedRevision provides explicit optimistic concurrency for future HTTP/API clients. */
    public CareerSave update(UUID authenticatedOwnerId, UUID saveId, long expectedRevision,
                             String name, String payload) {
        CareerSave current = getForOwner(authenticatedOwnerId, saveId);
        if (expectedRevision < 1 || current.getRevision() != expectedRevision) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Career save changed; reload before saving again");
        }
        String normalizedName = normalizeName(name);
        String validatedPayload = validatePayload(payload);
        if (saves.existsByOwnerPlayerIdAndSaveNameIgnoreCase(authenticatedOwnerId, normalizedName)
                && !current.getSaveName().equalsIgnoreCase(normalizedName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A save with this name already exists");
        }
        JsonNode root = parse(validatedPayload);
        current.replaceSnapshot(normalizedName, readFormatVersion(root),
                readOptionalInt(root, "seasonYear", 1950, 2200),
                readOptionalInt(root, "nextRound", 0, 100), validatedPayload);
        try {
            return saves.saveAndFlush(current);
        } catch (OptimisticLockingFailureException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Career save changed concurrently; reload before saving again", ex);
        }
    }

    public void delete(UUID authenticatedOwnerId, UUID saveId) {
        CareerSave save = getForOwner(authenticatedOwnerId, saveId);
        saves.delete(save);
    }

    private static void requireOwner(UUID ownerId) {
        if (ownerId == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                "Authenticated player identity is required");
    }

    private static String normalizeName(String name) {
        if (name == null || name.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save name is required");
        String normalized = name.trim();
        if (normalized.length() > 80) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save name must be 80 characters or fewer");
        return normalized;
    }

    private String validatePayload(String payload) {
        if (payload == null || payload.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save payload is required");
        if (payload.length() > MAX_PAYLOAD_CHARACTERS) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Save payload exceeds the 10 MB limit");
        JsonNode root = parse(payload);
        if (!root.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save payload must be a JSON object");
        return payload;
    }

    private JsonNode parse(String payload) {
        try { return objectMapper.readTree(payload); }
        catch (Exception ex) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save payload is not valid JSON", ex); }
    }

    private int readFormatVersion(JsonNode root) {
        JsonNode version = root.get("saveFormatVersion");
        int result = version != null && version.canConvertToInt() ? version.asInt() : CURRENT_SAVE_FORMAT_VERSION;
        if (result < 1 || result > CURRENT_SAVE_FORMAT_VERSION) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported save format version");
        }
        return result;
    }

    private Integer readOptionalInt(JsonNode root, String key, int min, int max) {
        JsonNode node = root.get(key);
        if (node == null || node.isNull()) return null;
        if (!node.canConvertToInt() || node.asInt() < min || node.asInt() > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid " + key + " metadata");
        }
        return node.asInt();
    }
}
