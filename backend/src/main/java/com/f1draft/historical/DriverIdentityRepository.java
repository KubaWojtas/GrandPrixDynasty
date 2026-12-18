package com.f1draft.historical;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface DriverIdentityRepository extends JpaRepository<DriverIdentity,Long> { Optional<DriverIdentity> findByNameIgnoreCase(String name); }
