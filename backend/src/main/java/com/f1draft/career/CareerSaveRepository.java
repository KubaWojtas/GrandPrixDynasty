package com.f1draft.career;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Every query is scoped to an owner; callers must supply an authenticated player's ID. */
public interface CareerSaveRepository extends JpaRepository<CareerSave, UUID> {
    List<CareerSave> findAllByOwnerPlayerIdOrderByUpdatedAtDesc(UUID ownerPlayerId);
    Optional<CareerSave> findByIdAndOwnerPlayerId(UUID id, UUID ownerPlayerId);
    boolean existsByOwnerPlayerIdAndSaveNameIgnoreCase(UUID ownerPlayerId, String saveName);
}
