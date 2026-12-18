package com.f1draft.career;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Authenticated cloud-save API. Ownership is always taken from the verified JWT subject. */
@RestController
@RequestMapping("/api/career-saves")
public class CareerSaveController {
    private final CareerSaveService saves;
    private final ObjectMapper mapper;

    public CareerSaveController(CareerSaveService saves, ObjectMapper mapper) {
        this.saves = saves;
        this.mapper = mapper;
    }

    public record SaveRequest(@NotBlank @Size(max = 80) String name, @NotNull JsonNode payload) {}
    public record UpdateSaveRequest(@NotBlank @Size(max = 80) String name, @NotNull JsonNode payload,
                                   @Positive long expectedRevision) {}
    public record SaveSummary(UUID id, String name, int saveFormatVersion, Integer seasonYear,
                              Integer currentRound, long revision, java.time.Instant createdAt,
                              java.time.Instant updatedAt) {}
    public record SaveSnapshot(UUID id, String name, int saveFormatVersion, Integer seasonYear,
                               Integer currentRound, long revision, JsonNode payload,
                               java.time.Instant createdAt, java.time.Instant updatedAt) {}

    @GetMapping
    public List<SaveSummary> list(@AuthenticationPrincipal Jwt jwt) {
        UUID owner = ownerId(jwt);
        return saves.listForOwner(owner).stream().map(CareerSaveController::summary).toList();
    }

    @GetMapping("/{id}")
    public SaveSnapshot get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return snapshot(saves.getForOwner(ownerId(jwt), id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SaveSnapshot create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SaveRequest request) {
        return snapshot(saves.create(ownerId(jwt), request.name(), serializePayload(request.payload())));
    }

    @PutMapping("/{id}")
    public SaveSnapshot update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                               @Valid @RequestBody UpdateSaveRequest request) {
        return snapshot(saves.update(ownerId(jwt), id, request.expectedRevision(), request.name(),
                serializePayload(request.payload())));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        saves.delete(ownerId(jwt), id);
    }

    private String serializePayload(JsonNode payload) {
        if (payload == null || !payload.isObject()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save payload must be a JSON object");
        }
        try { return mapper.writeValueAsString(payload); }
        catch (JsonProcessingException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save payload could not be encoded", ex);
        }
    }

    private static UUID ownerId(Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated player identity is required");
        }
        try { return UUID.fromString(jwt.getSubject()); }
        catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authenticated player identity is invalid", ex);
        }
    }

    private static SaveSummary summary(CareerSave save) {
        return new SaveSummary(save.getId(), save.getSaveName(), save.getSaveFormatVersion(),
                save.getCareerSeasonYear(), save.getCurrentRound(), save.getRevision(),
                save.getCreatedAt(), save.getUpdatedAt());
    }

    private SaveSnapshot snapshot(CareerSave save) {
        try {
            return new SaveSnapshot(save.getId(), save.getSaveName(), save.getSaveFormatVersion(),
                    save.getCareerSeasonYear(), save.getCurrentRound(), save.getRevision(),
                    mapper.readTree(save.getPayload()), save.getCreatedAt(), save.getUpdatedAt());
        } catch (JsonProcessingException ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Stored career save is invalid", ex);
        }
    }
}
